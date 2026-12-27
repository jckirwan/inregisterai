# Using a registry from .NET

A .NET app can follow a registry live and can write to it. This page covers MAUI, Blazor and ASP.NET Core. It also covers SignalR, which is **not needed** but fits some teams.

**What was run, and what was not.** The messages and routes below were read from the service code and checked against a running registry. The C# on this page is a sketch written to match them. It has not been compiled or run, so treat it as a starting point and check it against your .NET version.

You need a registry to talk to. See [the registry service](registry.md), or run one on your machine with [getting started](getting-started.md#5-start-the-registry-on-a-copy) (on Windows, see [Windows](windows.md)).

## The live feed is a plain WebSocket

`/live` is an ordinary WebSocket (RFC 6455) that carries JSON text messages. Nothing about it is specific to a browser. Any client that can open a WebSocket can follow a registry. In .NET that is `System.Net.WebSockets.ClientWebSocket`.

### The messages

Every message, in both directions, is a JSON object with `"v": 1`, the protocol version.

You send:

```json
{ "v": 1, "type": "subscribe", "keys": ["brands", "page:landing-page:en"] }
{ "v": 1, "type": "unsubscribe", "keys": ["brands"] }
```

The service sends:

```json
{ "v": 1, "type": "state", "key": "brands", "version": 3, "value": "/* the CSS */" }
{ "v": 1, "type": "error", "message": "..." }
{ "v": 1, "type": "error", "key": "page:nope:en", "message": "There is no state with the key \"page:nope:en\"." }
```

- On subscribing, you are sent each key's current value at once, then again whenever the value changes. `version` goes up by one for that key each time. `value` is always a string: CSS for `stylesheet` and `brands`, JSON text for `definition`, HTML for a page key.
- The keys are `stylesheet`, `brands`, `definition` and `page:<name>:<language>`.
- A connection may subscribe to 64 keys. A message may be up to 64 KB.
- The service closes the socket with code `4002` for a message that is not a JSON object, `4001` when you are too slow to read, `1009` for a message that is too large, and `1001` when it stops. A close is not the end: connect again, and you are sent the latest values.
- It pings every 30 seconds. `ClientWebSocket` answers pings by itself, as long as you keep reading.
- The handshake needs a `Host` the registry answers for. A local registry answers `localhost` and `127.0.0.1`. A hosted one answers the names in `INREGISTER_HOSTS`. `ClientWebSocket` sends no `Origin` header, which a local registry accepts.

The full list of routes and limits is in [the registry service](registry.md#the-live-socket).

### A client that follows a registry

A sketch of a loop that connects, subscribes, reads whole messages and reconnects with a growing wait:

```csharp
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;

public sealed class RegistryFollower
{
    private readonly Uri _live;
    private readonly string[] _keys;
    private readonly Action<string, int, string> _onState;

    public RegistryFollower(string registryUrl, string[] keys, Action<string, int, string> onState)
    {
        // https://registry.example.com becomes wss://registry.example.com/live
        var builder = new UriBuilder(registryUrl.TrimEnd('/') + "/live");
        builder.Scheme = builder.Scheme == "https" ? "wss" : "ws";
        _live = builder.Uri;
        _keys = keys;
        _onState = onState;
    }

    public async Task RunAsync(CancellationToken stop)
    {
        var wait = TimeSpan.FromMilliseconds(500);
        while (!stop.IsCancellationRequested)
        {
            try
            {
                using var socket = new ClientWebSocket();
                await socket.ConnectAsync(_live, stop);
                wait = TimeSpan.FromMilliseconds(500);

                var subscribe = JsonSerializer.Serialize(new { v = 1, type = "subscribe", keys = _keys });
                await socket.SendAsync(Encoding.UTF8.GetBytes(subscribe), WebSocketMessageType.Text, true, stop);

                await ReadAsync(socket, stop);
            }
            catch (OperationCanceledException) { return; }
            catch (WebSocketException) { /* the connection was lost: wait and connect again */ }

            // Wait longer each time, up to 15 seconds, with some chance in it so many clients do not return at once.
            await Task.Delay(wait + TimeSpan.FromMilliseconds(Random.Shared.Next(0, (int)wait.TotalMilliseconds)), stop);
            wait = TimeSpan.FromMilliseconds(Math.Min(wait.TotalMilliseconds * 2, 15_000));
        }
    }

    private async Task ReadAsync(ClientWebSocket socket, CancellationToken stop)
    {
        var buffer = new byte[16 * 1024];
        using var message = new MemoryStream();
        while (socket.State == WebSocketState.Open)
        {
            var part = await socket.ReceiveAsync(buffer, stop);
            if (part.MessageType == WebSocketMessageType.Close) return;
            message.Write(buffer, 0, part.Count);
            if (!part.EndOfMessage) continue; // a message can arrive in pieces

            using var json = JsonDocument.Parse(message.ToArray());
            message.SetLength(0);
            var root = json.RootElement;
            if (root.GetProperty("v").GetInt32() != 1) continue;

            switch (root.GetProperty("type").GetString())
            {
                case "state":
                    _onState(
                        root.GetProperty("key").GetString()!,
                        root.GetProperty("version").GetInt32(),
                        root.GetProperty("value").GetString()!);
                    break;
                case "error":
                    Console.Error.WriteLine($"registry: {root.GetProperty("message").GetString()}");
                    break;
            }
        }
    }
}
```

Use it:

```csharp
var follower = new RegistryFollower("https://registry.example.com", new[] { "brands", "definition" }, (key, version, value) =>
{
    // key is "brands" or "definition". value is the whole new value as text.
});
await follower.RunAsync(cts.Token);
```

The browser's `followRegistry` does the same, and also skips a value it has already handed over after a reconnect. If your app should not redo work for an identical value, keep the last `value` for each key and compare.

## MAUI

`bun run generate` already writes a MAUI target: `generated/maui/Brand.<id>.xaml`, one resource dictionary per brand, and `Words.<language>.resx`. Only brand settings and words are written for MAUI. There are no MAUI blocks. A brand with a dark side also gets `Dark.` keys, which you bind with `AppThemeBinding` ([how](brands.md#the-dark-side-outside-the-web)).

A brand dictionary has one entry per setting, keyed by the setting's name in Pascal case (`--button-surface` is `ButtonSurface`, `--space-1` is `Space1`):

```xml
<x:Double x:Key="Space1">4</x:Double>
<Color x:Key="ButtonSurface">#2447F9</Color>
<x:String x:Key="MotionQuick">140ms</x:String>
```

A colour written as `#rrggbb` is a `Color`. A value in `px` is an `x:Double` with the number. Anything else is an `x:String`. Each dictionary has every setting of its brand with every `var()` already followed through.

Words with number forms (such as `team.count`) are left out of the `.resx` files and listed in `generated/PHONES-NOTE.txt`, because each platform keeps plurals its own way.

### Add the brands to an app

Add the generated files to the project, then merge one:

```csharp
Application.Current!.Resources.MergedDictionaries.Add(new BrandA());   // BrandA is the XAML class made from Brand.a.xaml
```

To switch brand, remove the old dictionary and add another. `DynamicResource` bindings update at once:

```xml
<Button BackgroundColor="{DynamicResource ButtonSurface}" TextColor="{DynamicResource ButtonText}" />
```

### Swapping when a `brands` message arrives

Be clear about what the live feed gives a MAUI app. The `brands` key's value is **CSS**: every brand's settings in the form the web uses, with the final values written out as `--name: value;` lines. It is not XAML. The `definition` key does not carry brand settings. So for a MAUI app to change when a brand changes, it has to turn that CSS into a dictionary itself. This is a sketch of how, not shipped and not tested.

The CSS has a block for the shared settings (`:root, :host { ... }`) and one block per brand (`[data-brand="a"], :host([data-brand="a"]) { ... }`). A setting may be `var(--other)`, which points at another setting in the same brand block or the shared block.

1. On a `brands` message, split the CSS into blocks and read each `--name: value;` line.
2. For the brand the app is showing, merge the shared block and the brand block, and follow each `var(--other)` to its value.
3. Turn each setting into a resource with the same rule the generator uses: name to Pascal case (`--button-surface` to `ButtonSurface`), `#rrggbb` to a `Color`, `<n>px` to a `double`, anything else a `string`.
4. Build a new `ResourceDictionary` and swap it in on the main thread:

```csharp
void ApplyBrand(IReadOnlyDictionary<string, string> settings)   // already resolved: no var() left
{
    var next = new ResourceDictionary();
    foreach (var (name, value) in settings)
    {
        var key = string.Concat(name.TrimStart('-').Split('-').Select(p => char.ToUpperInvariant(p[0]) + p[1..]));
        if (Color.TryParse(value, out var colour) && value.StartsWith('#')) next[key] = colour;
        else if (value.EndsWith("px") && double.TryParse(value[..^2], out var size)) next[key] = size;
        else next[key] = value;
    }

    MainThread.BeginInvokeOnMainThread(() =>
    {
        var merged = Application.Current!.Resources.MergedDictionaries;
        merged.Clear();
        merged.Add(next);
    });
}
```

This is a gap you should know about: there is no live key for ready-made tokens. If your team wants one, the natural place is a new key in `packages/service/src/live.ts` that serves the resolved settings as JSON, the same data `generate` writes to `tokens/tokens.json`. Until then, the CSS is the only live source of brand settings, and a MAUI app can also simply be rebuilt with fresh `generate` output.

## Blazor and ASP.NET Core

- **Blazor WebAssembly.** The browser's WebSocket is used under `ClientWebSocket`, so the follower above works in the browser. Or use the web runtime from a release in JavaScript (`followRegistry`) through JS interop. See [using it in a site](using-in-a-site.md#following-a-registry-live).
- **Blazor Server and ASP.NET Core.** Run the follower in a `BackgroundService` on the server. It can keep the latest `brands` CSS and `definition` JSON in memory and serve them to pages, or push to clients (next section).
- **Pages as HTML.** The registry serves each page as HTML5 at `/pages/<name>?lang=en&brand=a`. That page is drawn with the definition's sample answers, not your data. To draw a page with real data, run the release's drawing service beside your app and post the data to it: see [drawing pages on a server that is not JavaScript](server-rendering.md).

## SignalR: when it fits

You do not need SignalR to use InRegisterAi on Windows or .NET. A plain WebSocket works everywhere. SignalR fits when a team's apps **already** use it and want the registry's changes to arrive the way their other live data does.

The pattern is a small bridge. One ASP.NET Core service holds one connection to the registry's `/live`, and re-sends each message to its clients through a SignalR hub.

**Reasons to choose it**

- One connection to the registry for many clients, instead of every client holding its own. The registry has one process and holds each subscriber in memory, so fewer connections is kinder to it.
- SignalR's reconnects and its fallbacks (server-sent events, long polling) behind old proxies and networks that block WebSockets.
- Sign-in and authorisation that match the rest of your app. The registry's `/live` is open for reading, and your hub can decide who sees what.

**The reason not to:** it is one more service to build, run and keep up. If your clients can reach the registry directly, they should.

### A sketch of the bridge (not shipped and not tested)

```csharp
using Microsoft.AspNetCore.SignalR;

public sealed class RegistryHub : Hub
{
    private readonly RegistryBridge _bridge;
    public RegistryHub(RegistryBridge bridge) => _bridge = bridge;

    // A client says which keys it wants, and is sent the latest value of each at once.
    public async Task Follow(string[] keys)
    {
        foreach (var key in keys)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, key);
            if (_bridge.Latest.TryGetValue(key, out var state))
                await Clients.Caller.SendAsync("state", key, state.Version, state.Value);
        }
    }
}

public sealed record Held(int Version, string Value);

public sealed class RegistryBridge : BackgroundService
{
    private readonly IHubContext<RegistryHub> _hub;
    public readonly System.Collections.Concurrent.ConcurrentDictionary<string, Held> Latest = new();

    public RegistryBridge(IHubContext<RegistryHub> hub) => _hub = hub;

    protected override Task ExecuteAsync(CancellationToken stop)
    {
        // The follower from the section above: one ClientWebSocket to the registry's /live.
        // The keys to follow are the ones your clients may ask for.
        var follower = new RegistryFollower("https://registry.example.com", new[] { "brands", "definition" }, (key, version, value) =>
        {
            Latest[key] = new Held(version, value);
            _ = _hub.Clients.Group(key).SendAsync("state", key, version, value);
        });
        return follower.RunAsync(stop);
    }
}

// Program.cs
// builder.Services.AddSignalR();
// builder.Services.AddSingleton<RegistryBridge>();
// builder.Services.AddHostedService(sp => sp.GetRequiredService<RegistryBridge>());
// app.MapHub<RegistryHub>("/registry");
```

The bridge must subscribe to every key any client may follow. This sketch fixes them in code. A page key could be added when a first client asks for it.

### A sketch of a client (not shipped and not tested)

```csharp
using Microsoft.AspNetCore.SignalR.Client;

var connection = new HubConnectionBuilder()
    .WithUrl("https://app.example.com/registry")
    .WithAutomaticReconnect()
    .Build();

connection.On<string, int, string>("state", (key, version, value) =>
{
    // The same three things the registry's own message carries.
});

// After a reconnect, join the groups again.
connection.Reconnected += _ => connection.InvokeAsync("Follow", new[] { "brands", "definition" });

await connection.StartAsync();
await connection.InvokeAsync("Follow", new[] { "brands", "definition" });
```

## Writing to the registry from .NET

Changes go in through the MCP endpoint, `/mcp`. There are two ways.

**An MCP client library.** .NET has an MCP SDK. Point it at `https://registry.example.com/mcp`, call the tools `find`, `get` and `register`, and send `Authorization: Bearer <token>`. The tools and their inputs are in [the registry service](registry.md#the-mcp-tools).

**Plain HTTP.** The endpoint takes a JSON-RPC message by POST. A `tools/call` for `register` was run against a registry on this endpoint with no earlier handshake. The write key goes in as a Bearer token. For a hosted registry the key is `INREGISTER_WRITE_KEY`. A local registry started with `--port` needs no key.

```csharp
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

var http = new HttpClient { BaseAddress = new Uri("https://registry.example.com") };
http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Environment.GetEnvironmentVariable("INREGISTER_WRITE_KEY"));
http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

var call = new
{
    jsonrpc = "2.0",
    id = 1,
    method = "tools/call",
    @params = new
    {
        name = "register",
        arguments = new { brands = new { a = new Dictionary<string, string> { ["--palette-blue"] = "#c2185b" } } },
    },
};

var answer = await http.PostAsync("/mcp", new StringContent(JsonSerializer.Serialize(call), Encoding.UTF8, "application/json"));
var body = await answer.Content.ReadAsStringAsync();

// The answer comes as a server-sent event: a line "event: message" and a line "data: {json}".
var data = body.Split('\n').First(line => line.StartsWith("data:"))["data:".Length..].Trim();
using var result = JsonDocument.Parse(data);
var text = result.RootElement.GetProperty("result").GetProperty("content")[0].GetProperty("text").GetString();
var refused = result.RootElement.GetProperty("result").TryGetProperty("isError", out var flag) && flag.GetBoolean();
Console.WriteLine(refused ? $"Refused: {text}" : text);
```

The answer text is the same one every tool sees: `Accepted. The registry is at version 2. Wrote brands/a.css.` or `Refused. Nothing was written.` followed by each problem. A call with no valid key gets HTTP `401`. A refusal is a normal answer with `isError` true, not an HTTP error.

See also [AI tools](ai-tools.md), [Windows](windows.md) and [the registry service](registry.md).
