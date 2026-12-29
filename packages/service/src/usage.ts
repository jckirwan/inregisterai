/** How `serve` is called. Kept apart from the service itself, so a tool can show it without loading the service. */
export const SERVE_USAGE = 'serve [definitionDir] [--out <generatedDir>] [--files <servedDir>] [--port <number>] [--public] [--run-post-generate]';

/** How `draw` is called: pages drawn to HTML for a site's own server, whatever language it is written in (0085). */
export const DRAW_USAGE = 'draw [<generatedDir>/web/definition.json] --port <number> [--follow <registry address>] [--hosted <its own host name> [--listen <address>] [--check]]   (the file may be left out with --follow; the key is read from INREGISTER_DRAW_KEY, and INREGISTER_PROJECT_KEY for a hosted project)';
