# 0158. A call may send files

**Status:** Accepted, 2026-12-30, #399. Built for the web
**Waits for:** the maintainer's yes to the shape `file` and to the gateway's limits.
**Box:** State: API and the gateway. Adds to [0096](0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md) and [0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)

## Context

A page can draw a `file-field`, and a constraint can judge the file's kind and size. Nothing could send it, over REST or GraphQL: the contract knew JSON only. A site had to write its own request beside the contract, with its own token and errors.

## Decision

- **`file` is a shape.** A call that writes may take one, or a list of them, at the top of its `takes`: `{ "job": "string", "cv": "file", "more?": ["file"] }`. In the generated client it is a `Blob`, which a `File` is.
- **It goes nowhere else (IR690).** Not into state, an action's `takes`, a setting, an event, an answer, a path or a call that reads. So no file is ever kept in state, in storage, in the address or in the API cache, and nothing has to remember to leave it out.
- **The page writes nothing new.** The file chosen in the `file-field` whose `name` is the field goes with the call, beside the words typed. A field no call takes is still not sent.
- **A call with a method and a path is sent as a form**, `multipart/form-data`. Each field is a part and each file is one. It is a form when no file was chosen too, so the backend reads one kind of body.
- **A connector is handed the files apart**, in `files`, and the ready form in `form`. The product builds no upload protocol. The recipes send them: `api-graphql` by the GraphQL multipart request convention, which the server must take, and `api-apollo` through a link of the site's that can. `api-apollo` refuses files until the site says it has one, since the usual link would send an empty object without a word.

### Through the gateway

A visitor's files go to the gateway beside the input, and it sends them on with the token added.

- **No session, nothing read.** The session is checked before the first byte of a file is taken, and again as for any call once they have come.
- **Limits.** 10 MB for one call's files and input together, a minute to arrive, and 16 such calls at once, since each is held in memory. The site changes them with `files: { most, wait, atOnce }`.
- **A header another site cannot add.** A form is the one body a browser sends to another site without asking first. So the client sends `ir-files: 1` with it, and the gateway takes no form without it.
- A site's own token still only reads, so no file goes with one. The registry's gateway takes none.

## What this is not

- **Not security.** The kind and the size are judged for the person's sake. The backend checks both again, looks at what is in the file, and gives it a name of its own.
- **Not for very large files.** There is no progress, no pause and no sending on after a break. For those, a call answers with an address to upload to, and the site's own code sends the file there.

## Turned down

- **A file as text inside the JSON.** It is a third larger, and it would sit in every log and tool that shows a call's input.
- **A connector told nothing.** One that only reads `input` would drop the file. What it reads of a call with files is told in `form` and `files`, and `body` is left out.
- **Streaming a file through the gateway.** A call refused with an old token is sent once more, so the gateway must still have the file.
