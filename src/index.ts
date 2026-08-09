#!/usr/bin/env node
import http from "node:http";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { closeImageRenderer } from "./image.js";
import { createServer, resolveImageMode } from "./server.js";

const args = process.argv.slice(2);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void closeImageRenderer().finally(() => process.exit(0));
  });
}

if (args.includes("--http")) {
  const portArg = args[args.indexOf("--http") + 1];
  const port = portArg && /^\d+$/.test(portArg) ? Number(portArg) : 3400;
  await startHTTP(port);
} else {
  const server = createServer(resolveImageMode("auto"));
  await server.connect(new StdioServerTransport());
  console.error("widget-studio MCP server running on stdio");
}

/**
 * Stateless Streamable HTTP mode for remote hosts (ChatGPT connectors, etc.):
 * a fresh server + transport pair per request, JSON-RPC POSTs on /mcp.
 */
async function startHTTP(port: number): Promise<void> {
  const httpServer = http.createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/mcp") {
      response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found. MCP endpoint: POST /mcp");
      return;
    }

    try {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = raw ? JSON.parse(raw) : undefined;

      // Stateless HTTP cannot see initialize-time capabilities, so gating is
      // impossible — always attach the PNG (hosts that mount the widget
      // ignore it; everyone else finally gets pixels). Override via env.
      const server = createServer(resolveImageMode("always"));
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      response.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(request, response, body);
    } catch (error) {
      if (!response.headersSent) {
        response.writeHead(500, { "Content-Type": "application/json" });
      }
      response.end(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32603, message: `Internal error: ${String(error)}` },
          id: null,
        }),
      );
    }
  });

  await new Promise<void>((resolve) => httpServer.listen(port, resolve));
  console.error(`widget-studio MCP server listening on http://localhost:${port}/mcp`);
}
