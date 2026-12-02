# PDF Generator API MCP Server

The official [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server for [PDF Generator API](https://pdfgeneratorapi.com). It connects Claude, ChatGPT, Cursor, VS Code and other MCP clients to your PDF Generator API account, so an AI assistant can generate PDFs from your templates, build and edit templates, manage workspaces, convert HTML and URLs to PDF, create e-invoices and run PDF tools such as watermarking, encryption and form filling.

## Quick start

1. **Add the server** to your MCP client:

   ```
   https://mcp.pdfgeneratorapi.com/mcp
   ```

2. **Sign in** with your PDF Generator API account when the client opens the sign-in page, and choose the workspace and what the assistant may do.
3. **Ask for a document**, for example *"Generate an invoice PDF for Northwind from my invoice template"* or *"Build a delivery note template with our logo and a packing list."*

The server is hosted: there is nothing to install and no API key or token to create. Each client's steps are under [Connect](#connect).

Learn more on the [PDF Generator API MCP server](https://pdfgeneratorapi.com/integrations/mcp-server-pdf-generator-api) page. To build a template from a text description in the editor, see the [AI template builder](https://pdfgeneratorapi.com/ai-template-builder).

## Connect

### Claude (claude.ai and Claude Desktop)

Open **Settings → Connectors**, choose **Add custom connector**, paste the URL and connect. Claude opens the PDF Generator API sign-in page.

### Claude Code

```bash
claude mcp add --transport http pdf-generator-api https://mcp.pdfgeneratorapi.com/mcp
```

Then run `/mcp` in Claude Code and choose **Authenticate**.

### ChatGPT

Add a custom MCP connector with the URL. ChatGPT opens the PDF Generator API sign-in page when you connect.

### Cursor

In `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{
  "mcpServers": {
    "pdf-generator-api": {
      "url": "https://mcp.pdfgeneratorapi.com/mcp"
    }
  }
}
```

### VS Code

Run **MCP: Add Server** from the Command Palette and choose HTTP, or add the server to `mcp.json` (**MCP: Open User Configuration** for every workspace, `.vscode/mcp.json` for one):

```json
{
  "servers": {
    "pdf-generator-api": {
      "type": "http",
      "url": "https://mcp.pdfgeneratorapi.com/mcp"
    }
  }
}
```

Start the server from `mcp.json` or **MCP: List Servers** to sign in. Its tools are used from Copilot Chat in **Agent** mode, with a signed-in GitHub Copilot account.

### Clients that only start local servers

A client that can only run local (stdio) servers connects through the [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) bridge, which handles the sign-in:

```json
{
  "mcpServers": {
    "pdf-generator-api": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://mcp.pdfgeneratorapi.com/mcp"]
    }
  }
}
```

How each client was tested, and what to do when one misbehaves: [client compatibility](https://github.com/pdfgeneratorapi/mcp-server/blob/v2/docs/clients.md).

## Signing in and permissions

When a client connects, you sign in to PDF Generator API and choose:

- **The workspace** the connection works in.
- **What it may do**, per module: templates, documents, forms and workspaces can each be None, Read only or Full; e-invoices and PDF tools are allowed or not. Full includes deleting, which the consent screen marks as permanent.
- **How long it lasts**: 1, 7, 30 or 90 days. A connection unused for 30 days also ends.

The client only finds the operations your choices allow. If it runs one outside them, it is asked to reconnect with the missing permission.

You get an email the first time an application connects to a workspace. To see or end connections, open **Settings → Connected applications** in the PDF Generator API dashboard. Clients that support it also end their connection when you remove the server.

## What it can do

The hosted server lists five tools and reaches every operation through them, so a client loads a few kilobytes of tool definitions instead of one tool per operation:

- `search_operations` finds the operations for a task, and shows each one's ID, the tool that runs it and how many tokens describing it costs.
- `describe_operation` returns what the operations a client is about to run take, with example arguments.
- `read_operation` runs an operation that only reads, `call_operation` one that creates or changes something, and `delete_operation` one that deletes something, so a client can ask before it changes anything, and again before it deletes.

The operations:

- **Templates**: list, read, create, update, copy, import from PDF, validate, manage versions, browse the template library, list the fonts templates can use and open the template editor.
- **Template builder**: `get_builder_guide`, `list_builder_tools` and `run_builder_tool` give the assistant the granular steps the PDF Generator API editor uses to build a template (add, change, move and remove components, pages and table rows; validate). The assistant does the work with its own model, so building a template this way spends none of your workspace's AI credits.
- **Page previews**: `preview_template` shows up to 3 pages of a template, saved or not, as images in the chat, stamped PREVIEW and without spending credits. `show_pdf_pages` does the same for any PDF, charged as a PDF to image conversion.
- **Documents**: generate PDFs (one or in batches, synchronously or asynchronously), and list, read and delete generated documents.
- **Forms**: list, read, create, import, update, share and delete forms, and read the form JSON schema.
- **Conversion and PDF tools**: HTML and URL to PDF, PDF to image, watermark, encrypt, decrypt, optimize, add accessibility tags, extract and fill PDF form fields, QR codes.
- **E-invoices**: UBL, CII, XRechnung and Factur-X.
- **Workspaces**: list, create and delete.

It also offers three prompts: `generate-pdf`, `convert-to-pdf` and `create-einvoice`.

## Running the 4.x server yourself

The hosted server is version 6. Its source is on the [`v2`](https://github.com/pdfgeneratorapi/mcp-server/tree/v2) branch, with its [changelog](https://github.com/pdfgeneratorapi/mcp-server/blob/v2/CHANGELOG.md).

This branch holds the 4.x server, which you run yourself, against your own API base URL, and authenticate with a JWT you create from your workspace's API credentials. The hosted server does not accept such a JWT: since version 5 it connects with OAuth only ([migrating from 4.x](https://github.com/pdfgeneratorapi/mcp-server/blob/v2/docs/migrating-from-4.x.md)).

It runs over stdio, for an MCP client on the same machine, or over streamable HTTP, for a deployment that several clients connect to.

```bash
npm install
npm run build
```

### stdio

Pass the JWT in the `BEARER_TOKEN_JWT` environment variable of your MCP client's configuration (in Claude Desktop: **Settings → Developer → Edit Config**):

```json
{
  "mcpServers": {
    "pdf-generator-api": {
      "command": "node",
      "args": ["/path/to/mcp-server/build/index.js"],
      "env": {
        "API_BASE_URL": "https://us1.pdfgeneratorapi.com/api/v4",
        "BEARER_TOKEN_JWT": "your-jwt-token-here"
      }
    }
  }
}
```

Replace `/path/to/mcp-server` with the path of this checkout and `your-jwt-token-here` with your JWT (see [Creating a JWT](#creating-a-jwt)).

### Streamable HTTP

```bash
npm run start:http
# MCP endpoint: http://localhost:3000/mcp
# Health check: http://localhost:3000/health
```

or with Docker:

```bash
docker compose -f deploy/docker-compose.yml up -d
# MCP endpoint: http://localhost:3001/mcp
```

A client passes the JWT in the `Authorization` header of each request. For a deployment at `https://mcp.example.com/mcp`, in Claude Code's configuration:

```json
{
  "mcpServers": {
    "pdf-generator-api": {
      "type": "streamable-http",
      "url": "https://mcp.example.com/mcp",
      "headers": {
        "Authorization": "Bearer your-jwt-token-here"
      }
    }
  }
}
```

A client that only starts local servers, such as Claude Desktop, connects through [`mcp-remote`](https://www.npmjs.com/package/mcp-remote):

```json
{
  "mcpServers": {
    "pdf-generator-api": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "https://mcp.example.com/mcp",
        "--header",
        "Authorization: Bearer your-jwt-token-here"
      ]
    }
  }
}
```

For a remote server, use a long-lived JWT (e.g. `--expiresIn 30d`) so it does not expire mid-session, and restart the MCP client after changing its configuration.

### Creating a JWT

Get your credentials from the [PDF Generator API dashboard](https://app.pdfgeneratorapi.com) under **Account Settings > API Integration**. You need three values:

- **Workspace ID** (`iss` claim): your numeric workspace identifier
- **Workspace Identifier** (`sub` claim): your workspace email or unique key
- **Secret Key**: the signing key for your JWT (keep this secret)

See [Creating a JWT](https://docs.pdfgeneratorapi.com/v4#section/Authentication/Creating-a-JWT) in the API documentation.

#### Node.js

```javascript
const jwt = require('jsonwebtoken');

const token = jwt.sign(
  {
    iss: 'YOUR_WORKSPACE_ID',       // e.g. "12345"
    sub: 'YOUR_WORKSPACE_IDENTIFIER' // e.g. "user@example.com"
  },
  'YOUR_SECRET_KEY',
  {
    algorithm: 'HS256',
    expiresIn: '24h'  // Token lifetime — see notes below
  }
);

console.log(token);
```

#### One-liner (npx)

```bash
npx jsonwebtoken-cli -- sign \
  '{"iss":"YOUR_WORKSPACE_ID","sub":"YOUR_WORKSPACE_IDENTIFIER"}' \
  'YOUR_SECRET_KEY' \
  --algorithm HS256 \
  --expiresIn 24h
```

#### Token lifetime

| Use case | Recommended TTL | Why |
|----------|----------------|-----|
| Local MCP (stdio) | `24h` or longer | MCP sessions can be long-lived; avoids mid-session expiration |
| Production (HTTP) | `1h` | Shorter-lived tokens reduce risk if leaked |
| CI/CD or scripts | `5m` – `15m` | Minimal exposure window for automated tasks |

The PDF Generator API validates the token on every request. If the token expires mid-session, subsequent API calls return `401 Unauthorized`: generate a new token and restart the MCP client.

#### Security

- **Never commit tokens or secret keys** to version control
- Use **environment variables** or a secrets manager to store your `BEARER_TOKEN_JWT`
- **Rotate secret keys** periodically in the PDF Generator API dashboard
- For HTTP mode, use **HTTPS** in production to protect tokens in transit

### Environment variables

| Variable | Mode | Default | Description |
|----------|------|---------|-------------|
| `API_BASE_URL` | Both | `https://us1.pdfgeneratorapi.com/api/v4` | PDF Generator API base URL |
| `BEARER_TOKEN_JWT` | Stdio | — | JWT token for authentication |
| `PORT` | HTTP | `3000` | Server port |
| `LOG_LEVEL` | Both | `info` | Logging level (`debug`, `info`, `warn`, `error`) |
| `SESSION_TTL_MINUTES` | HTTP | `30` | Session idle timeout in minutes |
| `CORS_ORIGIN` | HTTP | `*` (all origins) | Comma-separated allowed origins |

Create a `.env` file in the repo root:

```bash
cp .env.example .env
```

### Regenerating

To regenerate after OpenAPI spec changes:

```bash
# Place the updated spec at docs/apiv4.json, then:
./scripts/generate-mcp.sh

# Or specify a custom input:
./scripts/generate-mcp.sh --input /path/to/apiv4.json
```

After regeneration, custom patches may need to be re-applied.

### Testing

```bash
npm run build
npm test
```

Test stdio mode manually:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | BEARER_TOKEN_JWT="your-token" npm run start:stdio
```

Test HTTP mode:

```bash
npm run start:http
curl http://localhost:3000/health
```

## Resources

- [PDF Generator API MCP server](https://pdfgeneratorapi.com/integrations/mcp-server-pdf-generator-api)
- [AI template builder](https://pdfgeneratorapi.com/ai-template-builder)
- [PDF Generator API documentation](https://docs.pdfgeneratorapi.com/v4)
- [MCP documentation](https://modelcontextprotocol.io)
