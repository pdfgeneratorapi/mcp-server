# Changelog

## 7.3.0 — 2026-12-30

### Security

- The runtime packages are updated: `axios` to 1.22.0, `hono` to 4.13.26, `@hono/node-server` to 1.19.18, `follow-redirects` to 1.16.2, `form-data` to 4.0.6 and `uuid` to 11.1.1.
- A call with more than 50,000 wrong values is refused with one line that says so.
- API credentials are cached for each client access token, and at most 10,000 are kept.
- `MCP_MAX_BODY_BYTES` applies to every request body, chunked ones included.
- One workspace may hold `MCP_MAX_SESSIONS_PER_SUBJECT` 2025-era sessions (default 50, `0` turns the limit off) through all its people and clients. At the limit its least recently active session that has been idle for `MCP_SESSION_MIN_IDLE_SECONDS` (default 120) is closed to make room, and that client opens a new one. When none is idle, the new session is refused with 429 and `Retry-After`. A session with a call running is never closed to make room.
- With scopes enforced, an access token without scopes runs only the operations that need none. Nothing changes over stdio.

### Changed

- `MCP_MAX_SESSIONS` and `MCP_MAX_BODY_BYTES` take whole numbers of 1 or more. The server does not start with any other value, such as `1MB`.

### Fixed

- `measure_text` with a template expression (`{%`) in a text, a font or another field runs on `call_operation`.
- `preview_template` of a saved template sent to `read_operation` with an `id` or `version_id` of the wrong type, such as `"42"`, is answered with the validation error there, instead of being sent to `call_operation` first.
- The server instructions say that a preview of a saved template runs on `read_operation` with no `definition` and no `data`, and that a `version_id`, `pages` and `resolution` are taken too.
- The answer to a cancelled call ends when the call is cancelled.

## 7.2.0 — 2026-12-21

### Fixed

- A call that can make the server fetch an address the model chose no longer runs on `read_operation`, which a client may run without asking (PGA-4443). Such a call runs on `call_operation`, so a client that asks before creating something asks first. The level is decided from the arguments, by what they hold, not by looking for addresses: an address can be written in ways a block list misses, such as `http:&#47;&#47;`.
  - `preview_template` runs on `read_operation` only for a saved template as it is stored: its `id`, and a `version_id`, with no `definition` and no `data`. A preview of a template not saved, with data, or with a field it does not take runs on `call_operation`.
  - `measure_text` runs on `read_operation` only when no text, font or other field holds a `<` or an `&`, which could start markup with an image or a stylesheet. Any other measure runs on `call_operation`.
  - `run_builder_tool` with a builder tool that only reads, such as `validate_template`, runs on `read_operation` only when sent with no data. Sent with data, which the template is laid out with, it runs on `call_operation`. A builder tool that changes the template still runs on `update_operation`.
  - A call sent to the wrong run tool is refused before it reaches the API, with an error naming the tool to use. `search_operations` and `describe_operation` name both tools for these three operations, and the server instructions and the `generate-pdf` prompt run a preview with data on `call_operation`.
  - `preview_template` and `measure_text` are no longer hinted read-only. The permissions they need are unchanged: `documents:write` for a preview, and `templates:read` for a measure and for a builder tool that only reads.

## 7.1.1 — 2026-12-10

### Changed

- `make_accessible` lists its seven default steps as the `default` of `options`, and each step carries a short note (`x-enumDescriptions`). For example, `add_tags` rebuilds any existing structure, and `clear_bookmarks` runs only with `clear_structure`. `options` says that only the listed steps run, and that an empty list runs the defaults: until now the API ignored the list and always ran the default steps.
- `generate_document` and `generate_document_async` say that `make_accessible` applies to PDF output only and is not applied when `testing` is true.

## 7.1.0 — 2026-12-09

### Added

- `sign_document` seals a PDF, from a URL or base64, with a digital signature (PAdES B-T) and a trusted timestamp: the seal the Document Viewer adds with a Simple Electronic Signature. It is invisible unless a PNG image and its place on a page are given, and it records the signer's details when they are. It needs Simple Electronic Signature in the pricing plan, turned on in Document settings. It runs on `call_operation` and needs `pdf:write`; left to its default output, the signed PDF comes back as a file.
- `validate_pdf_signatures` reports on every signature a PDF from a URL or base64 carries: who signed, when a timestamp authority attested it, whether the signed bytes are unchanged and whether the certificate chains to a trusted root, as `get_document_signatures` does for a stored document. It changes nothing but spends a credit, so, like `extract_form_fields`, it runs on `call_operation` and needs `pdf:write`.
- `search_operations` finds them in the words people use: "esign" finds `sign_document`, "verify the signatures in a PDF" finds `validate_pdf_signatures`, and a search for a signing link still finds `generate_viewer_url` first. Their descriptions keep the notes on visible signatures, plans, verdicts and cost in sections, which the search leaves out, as it does for the e-invoices' credit notes.
- A viewer link's `prefill`, in `generate_viewer_url` and `store_document`, takes `signature_type`: `draw`, `simple-electronic-signature`, `draw-simple-electronic-signature`, or null for the organization's signing settings.

## 7.0.1 — 2026-12-08

### Fixed

- Each tool in `tools/list` carries its title at the top level, where the MCP specification puts it since 2025-06-18, as well as in its annotations, so a client or a directory that reads only the top-level `title` finds it.

## 7.0.0 — 2026-12-03

### Breaking

- Each run tool runs one kind of operation and no other, so its hints hold for every run of it. `tools/list` lists six tools. `update_operation` is new: it runs the operations that change or replace something stored, `update_template`, `update_form`, `promote_template_version` and `run_builder_tool` with a builder tool that changes the template, and is hinted destructive, like `delete_operation`, so a client may ask before running it. `call_operation` runs only the operations that create or generate something, and is titled "Run a Create Operation". Neither `call_operation` nor `delete_operation` runs an operation that only reads any more, and `delete_operation` runs deletes only, so it is now hinted idempotent. A run sent to the wrong tool is refused before it reaches the API, with an error naming the tool to use.
- A client that keeps the tool list it fetched before the upgrade, as ChatGPT does for an app, has no `update_operation`, so it cannot update a template or a form, promote a template version or change a template with the builder until its tools are refreshed. The refusal tells the model to ask the user to refresh this server's tools, or to remove the server and add it again.
- A document left to the default output, `base64`, comes back as a file, an embedded resource, not as the JSON text the API sends. A call that asks for `output: "base64"` itself still gets the text. See Changed.

### Changed

- The server's own address, such as https://mcp.pdfgeneratorapi.com/, serves a short page saying what the server is, its URL and how a connection is made and ended, with links to the documentation, the API reference, the privacy notice, the terms and support. It replaces the StreamableHTTP test client, and has no scripts.
- A document left to the default output, `base64`, of the generate operations, the HTML and URL conversions, `generate_qr_code`, `convert_pdf_to_image`, `create_facturx_einvoice` and the PDF tools comes back as `output: "file"` does (except `fill_form_fields`, whose answer the API does not mark as base64): a short line naming the file, its type and size, and the file as an embedded resource. The API sends such a file as base64 inside JSON, which reached the client as text: a one-page PDF cost it thousands of tokens. A call that asks for `output: "base64"` itself still gets that JSON, to pass the document to another operation as its `file_base64`; the server instructions and `call_operation` say so, and to do that rather than ask for a link, which would store the document for 30 days. `convert_pdf_to_image` gets a file a page, each line saying which of them it is, in page order. What the answer says besides the file, such as `optimize_document`'s size stats, comes on that line as JSON. A file the client reads as text, such as an XML e-invoice or an HTML document, still comes back as the JSON the API sent.

### Fixed

- An API error reaches the client with up to 2000 characters of its body, up from 200, so a validation error that lists several fields arrives with its message and the field errors that fit, about 20, rather than cut off after the first. The server's own log still keeps the first 200 characters.
- A call answered with a file whose name has a `%` in it, such as `50%_off.pdf`, no longer fails with "URI malformed": a plain `filename=` is taken as it is, and only the RFC 5987 `filename*=` form is percent-decoded, in UTF-8 or ISO-8859-1.

## 6.0.0 — 2026-11-25

### Breaking

- The operations are no longer tools of their own. `tools/list` lists five tools, about 4.4 KB of definitions instead of about 89 KB: `search_operations` finds the operations for a task, `describe_operation` returns what they take, `read_operation` runs an operation that only reads, `call_operation` one that creates or changes something, and `delete_operation` one that deletes something. The template builder (`get_builder_guide`, `list_builder_tools`, `run_builder_tool`) and the page previews (`preview_template`, `show_pdf_pages`) are operations too. Each operation takes the same arguments and returns the same result as its tool did.
- A call to an operation's old tool name, such as `get_templates`, is refused with an error that names the tool to run it with.
- A client that keeps the tool list it fetched before the upgrade, as ChatGPT does for an app, has none of the five tools, so every call it makes is refused: refresh this server's tools in the client (in ChatGPT, refresh the app), or remove the server and add it again. The refusal asks the model to tell the user so. See [docs/clients.md](docs/clients.md#client-notes). Such a call is logged with the refusal `operation_as_tool` and the operation it named, apart from `unknown_tool`, so the clients still on an old list can be counted.

### Added

- `search_operations` ranks the operations for a few plain words, such as "add a watermark", and lists each match's ID, title, category, the tool that runs it and roughly how many tokens describing it costs: 10 by default, at most 25. It finds an operation by words the API doesn't use too, such as "compress" for `optimize_document` or "ZUGFeRD" for `create_facturx_einvoice`. A search can be narrowed to a category (`templates`, `documents`, `workspaces`, `forms`, `pdf`, `einvoice` or `status`), and an empty query lists one.
- `describe_operation` returns up to 5 operations at a time: each one's description, its whole input schema, with the required fields, the alternatives and the patterns the simplified tool schemas left out, example arguments that fill every required field, and the tool that runs it.
- `read_operation` is hinted read-only, so a client can run it without asking first. `call_operation` is hinted as a change that destroys nothing. `delete_operation`, the only tool hinted destructive, runs the five deletes, so a user who always allows `call_operation` is still asked before anything is deleted. A run tool runs any operation at its level or below; one above it is refused before it reaches the API, naming the tool to use. A `run_builder_tool` run whose builder tool only reads counts as a read.
- `measure_text` measures up to 20 texts in one call the way a template's text components draw them: for each, given a box `width`, a `fontSize` in pixels and optionally a `fontFamily` from `list_fonts`, `bold` or `italic`, a `lineHeight` and a `letterSpacing` in pixels (-10 to 100, as a text component's), it returns its width on one line, the `lines` it breaks into, its `height` and `line_height`, in `cm` or `in`, and whether it `fits_on_one_line`. A text with HTML gets its height only. It needs `templates:read` and uses no credits. Needs the API release with `POST /templates/measure-text`; before it, the tool answers 404.
- `get_template`, `get_template_version` and `get_template_library_item` take `images`: `omit` replaces every file embedded in the template, an image given as a data URI and the background PDF, with a short marker naming its type and size, such as `[omitted: image/png, 48 KB]`, so a template that carries pictures can be read for its structure. A template read that way is changed with `run_builder_tool`; sent back whole, the API refuses it. `get_template_library_items` opens up to 5 library templates in one call, each once, in the order of `ids`, and takes `images` too; with their images, five templates can be too large to read, so it asks for `omit` unless the images are needed. A library template read without its images cannot be sent back as a new template: read it with its images to base one on it. `docs/apiv4.json` is the API's 4.0.36 spec. Needs the API release with them; before it, `images` is ignored and `get_template_library_items` answers 404.
- `get_templates` takes `search`, which matches a template's id, name, tags or dates, and sorts with `order_by` (`id`, `name`, `is_draft`, `created_at` or `updated_at`; `updated_at` when left out) and `order_direction` (`desc` when left out); the API ignores all three when `name` or `tags` is set. `get_workspaces` takes `search`, `order_by`, `order_direction` and `activated` (`1` or `0`), and `get_documents` takes `search` and `format` (`pdf` or `html`).
- The generate tools take `attachments`, PDF or XML files embedded into the generated PDF (each a `name` ending in `.pdf` or `.xml`, and its base64 `content`), `print`, which opens the print dialog when the PDF is opened, and `empty_labels`, the label positions to leave empty at the start of the first sheet. `template.id` may be a public template id, and `template.data` a public URL that returns the JSON data or the data as a JSON string; `open_editor` takes `data` the same way, and `create_facturx_einvoice` a public template id too. Before, the tools refused these before they reached the API.
- `create_einvoice` takes every `type` the API has: `XRECHNUNG-UBL`, `XRECHNUNG-CII` and the Factur-X profiles (`Factur-X-XRechnung`, `Factur-X-Extended`, `Factur-X-EN16931`, `Factur-X-Basic`, `Factur-X-BasicWL`, `Factur-X-Minimum`) as well as `UBL` and `CII`.
- `make_accessible` answers with a `url` or a `viewer` link as well as a file or base64, and lists the processing `options` it takes.
- The generate operations take `display_mode`, how a PDF viewer opens the document: its page `layout` (`SinglePage`, `OneColumn`, `TwoColumnLeft` or `TwoColumnRight`), the panel it opens with, `mode` (`UseNone`, `UseOutlines`, `UseThumbs` or `FullScreen`), and its `zoom` (`fullpage`, `fullwidth`, `real` or `default`). It applies to PDF output, and a value left out takes its default: left out, `zoom` is `fullwidth`, so `default` has to be sent to leave the zoom to the viewer, with no open action. `null` is the same as leaving `display_mode` out. A search for `display_mode`, `zoom`, `thumbnails`, `bookmarks`, `fullscreen` or `testing` finds the generate operations too, below an operation made for the job. Needs the API release that has it.

### Changed

- A refused argument in a union, such as an object-or-null field like `display_mode`, says what is wrong with it rather than only "Invalid input". When one option takes the value's type, its issues are given: the field and the values an enum allows. When every option is a type mismatch, the types are named: `Expected object or null, received string`. When no value was given, it says `Required`.
- A search ranks an operation made for a job above one that only takes it as an argument: `pdf thumbnails` and `display pdf` find `show_pdf_pages`, and `test template` finds `validate_template`. It reads a description's summary and the headings of its bold sections, not their text, so the e-invoice operations' credit-note instructions lead no search about other things to them, while `credit note` finds them by the heading. Words a description uses only to say what an operation can't do, such as Factur-X's preview, are left out.
- The operations' argument schemas follow the API spec in their limits and descriptions too, and a test keeps them doing so. Where the spec gives a length, a longer value is refused before it reaches the API: `copy_template`'s name (120), `store_document`'s name and the file name of `encrypt_document` and `decrypt_document` (128), their owner and user passwords (32), the file name of the HTML and URL conversions and of `create_facturx_einvoice` (255), and the document author of the generate operations, `create_facturx_einvoice` and `make_accessible` (255). Every length limit, these and the ones the tools had, now counts Unicode code points, as the API does, rather than UTF-16 units, so a value of emoji is no longer refused at half its limit. It counts the value as sent, though the API trims it first, so a value padded with whitespace past its limit is refused here. A job id that is not a UUID is refused too, and `store_document`'s name no longer gives an empty default, which the API refuses. The language fields say they take a BCP 47 tag, such as `en` or `de-AT`, `create_xrechnung_einvoice`'s `type` says what `UBL` and `CII` produce, and the template operations name `get_template_schema` for the payload structure. The file URLs of the PDF operations no longer carry a `format` that is not one, and give the spec's example URL, which `describe_operation` shows in place of a placeholder.
- The file name of `add_watermark`, `optimize_document`, `make_accessible` and `fill_form_fields` is refused past 128 characters, as the API refuses it, and `store_document`'s name when it is empty. `create_workspace` requires its body, the `identifier`, rather than leaving a call without one to the API to refuse. The generate operations no longer say their `template` takes a version: the API ignores one.
- The e-invoice operations say how to make a credit note: the type code to set, how to reference the original invoice, and that amounts stay positive, as an invoice's. They name `get_einvoice_schema` for the payload structure and the type codes. The descriptions of an image, a page's background image and a QR code's logo list WebP and AVIF among the formats. `docs/apiv4.json` is the API's current spec, still numbered 4.0.36: the API bumps the number once per release.
- Permissions apply to operations: a search finds only the operations the connection's grant allows, and a run outside the grant is answered with the `insufficient_scope` step-up challenge for the permission its operation needs. All five tools are listed whatever the grant, so a read-only connection can still be asked for a permission it lacks.
- The list operations (`get_templates`, `list_template_versions`, `get_documents`, `get_workspaces` and `get_forms`) return at most 50 records a page. `per_page` takes a whole number from 1 to 50 and `page` a whole number from 1; anything else is refused before it reaches the API. Left out, `per_page` is the API's 15. The server instructions ask clients to narrow a list with its search and filters rather than read every page, and to run calls one after another, not at the same time: the API takes 2 requests a second, and a template takes one builder step at a time.
- The log line of a `read_operation`, `call_operation` or `delete_operation` call names its operation in `operation`, whether it ran or was refused, and the builder tool of a builder run in `builder_tool`. Log queries that counted calls by `tool` count them by `operation` now, with `outcome` `ok` for the calls that ran. A search's query is not logged, like every other argument.
- The server instructions and the `generate-pdf`, `convert-to-pdf` and `create-einvoice` prompts guide clients through the five tools. They ask for a document as a link (`output` `url` or `viewer`) only when the user wants one, because a link stores the document for 30 days; `generate-pdf` shows the filled template with `preview_template` and generates the document only when the user wants it, so no PDF lands in the chat unless asked for.
- The generate tools offer `format` `pdf` and `html` only, as the API's spec does: `xlsx` and `zip` are deprecated, and the tools now refuse them before they reach the API.
- The tools refuse what the API refuses with a 422, before it reaches the API: a template name that is empty or longer than 120 characters, a workspace identifier longer than 120, a document name longer than 255, a callback, URL-to-PDF or QR code logo URL that is not https, QR code content longer than 4296 characters or a colour that is not hex, an imported `form` without its `name` and `actions`, and a Factur-X `template` without its `id` and `data`. A page's `layout` may be the empty array older templates store. `docs/apiv4.json` is the spec the API's production release serves (4.0.35), and the tool catalogue test now finds no field where a tool and the spec differ.
- Tool results that are JSON reach the client compact, without indentation. Indented, a template or a template library item came to about twice its size, which pushed most library items past a client's output limit; the content is the same.

## 5.4.0 — 2026-11-11

### Added

- A page takes a background colour: `backgroundColor` on a page of `create_template`, `update_template` and `validate_template`, in hex (`#RRGGBB` or `#RGB`; empty or `null` for none). It fills every sheet the page runs onto, edge to edge, under everything on it, its background image included; on a sheet of labels it fills each label. A colour that is not hex is refused before it reaches the API. The template builder's `update_page` step sets it on one page or on every page without resending the template. Needs the API release with the page background colour; before it, the colour is not kept.
- A page background colour takes an alpha: `#RRGGBBAA`, `#RGBA`, `rgb()` or `rgba()`, as well as `#RRGGBB` and `#RGB`. A translucent one is lighter, the white of the paper showing through. `docs/apiv4.json` is the API's 4.0.35 spec. Components take an `opacity` and colours with an alpha too; `get_template_schema` and the builder guide describe them. Needs the API release with them; before it, an alpha is refused.
- `preview_template` shows up to 3 pages of a template as PNG images in the chat, in one call: a saved template by its `id`, with a `version_id` for one of its versions, or a template not saved yet by its `definition`, as `create_template` takes it. `pages` is one page or a range, the first page when left out, and `resolution` is 72 to 150 DPI, 100 when left out. Every page carries a PREVIEW stamp; a preview uses no credits and stores nothing. It needs `documents:write`. Needs the API release with `POST /documents/preview`; before it, the tool answers 404.
- `show_pdf_pages` shows up to 3 pages of a PDF, from a public URL or base64, as PNG images in the chat, where `convert_pdf_to_image` answers with a zip file. It takes `pages` and `resolution` as `preview_template` does, is charged as a PDF to image conversion for each page shown, and refuses a range of more than 3 pages before it reaches the API. It needs `pdf:write`.
- A page says how its background image covers the page: `backgroundImageFit` on a page of `create_template`, `update_template` and `validate_template`, `stretch` (the default, as when none is set), `contain` (fitted inside the page, keeping its proportions) or `cover` (filling the page, keeping its proportions, what overflows cut off), centred. A background image can be an SVG. A fit that is not one of the three is refused before it reaches the API. The template builder's `update_page` step sets it too. Needs the API release with it; before it, the fit is not kept.
- The server instructions and `show_pdf_pages` point clients at `preview_template` to look at a template, and tell them not to generate a document for that: `generate_document` uses credits, and `output: url` stores the document for 30 days.
- `open_editor` opens the editor in Japanese (`ja`) and Portuguese (`pt`) too, so its `language` takes the eight languages the API's spec lists: `en`, `et`, `cs`, `sk`, `ru`, `de`, `ja` and `pt`. Before, the tool refused them before they reached the API.

## 5.3.0 — 2026-11-02

### Added

- `list_fonts` lists the fonts the workspace's templates can use, so a client picks a `fontFamily` instead of guessing one; an unknown font is drawn with Open Sans. Each font has its `id`, its name, the styles it has glyphs of its own for, and the Unicode blocks it has at least half of, in percent. `covers` keeps only the fonts that can draw every character of a text, such as `₹` or `✓`. Needs the API release with `GET /fonts` (PGA-4180); before it, the tool answers 404.
- `get_form_schema` returns the form JSON schema, as `get_template_schema` does for templates. It needs no scope.
- `convert_url_to_pdf` can wait for a page that keeps loading after its network settles, such as a single-page application: `wait_for_css` waits for an element (`wait_for_css_state`: `present` or `visible`), `wait_for_js` for an expression to be true, up to `wait_timeout` seconds, and `on_wait_timeout` either fails or prints the page as it is.
- `get_forms` takes `search`, which matches a form's name or id, and sorts with `order_by` and `order_direction`.

### Changed

- `create_form` and `update_form` take every field type the API does: `select`, `multi-select`, `table`, `image` and `pdf` as well as text, numbers, dates and signatures. A field can have a `default`, a `description`, and `subRows`: the choices of a select field, or the columns of a table. The tools now refuse a form without a name, actions or fields, and a field without its label, name, type and `required`, as the API does. `import_form` no longer offers `fields`: an imported form's fields come from the PDF.

### Fixed

- `update_template` no longer needs `name`. An update replaces only the top-level fields it sends, so `{"fontSubsetting": false}` changes that setting and keeps the stored name; the tool refused it before it reached the API. Needs the API release that accepts an update without a name (PGA-4225); before it, the API answers 422. `create_template` and `validate_template` still need a name.
- `create_template`, `update_template` and `validate_template` take every page format the API does: A2, A3, A4, A5, letter, label and custom, where they took only A4, letter and custom and refused an A3 template before it reached the API. Any other size is custom with `width` and `height`. A layout needs `format`, `orientation` and all four `margins`, as the API already required; the tools now say so, and refuse a layout without them instead of passing on the API's 422. `rotation` and `emptyLabels` are whole numbers, and `components` points to `get_template_schema` for each `cls`'s fields. A page's `margins` are its right and bottom only, as the API stores them; its top and left are the layout's. Needs the API release where A2 and A3 have a size of their own (PGA-4204); before it, an A2 or A3 layout sent without `width` and `height` gets A4's size.
- `convert_url_to_pdf` and `convert_html_to_pdf` work with only the URL or the HTML. The API now applies the defaults the spec documents, `a4` and `base64`, and names the document; since 5.2.1, which sends only the arguments the client gave, leaving out `paper_size`, `filename` or `output` got a 422. Needs the API release with PGA-4228; before it, send all three. The tools also require what the API does, and refuse a call without it instead of passing on a 422: the `url` or `content` to convert, a batch's `template`, a new workspace's `identifier`, and the `callback` and its `url` for asynchronous generation.

## 5.2.1 — 2026-10-28

### Fixed

- A tool call sends only the arguments the client gave. Validation filled in every schema default the client left out, so `update_template` without `fontSubsetting` or `barcodeAsImage` set a stored `true` back to `false`, and document tools sent the author `"Organization name"` in the metadata. The API applies its own defaults to what is missing. The tool schemas still show the defaults.

## 5.2.0 — 2026-10-27

### Changed

- `update_template` and the server instructions point to the template builder for changing a few components: `run_builder_tool` with `patch_component`, `add_component` or `remove_component` changes one component without resending the template. `update_template`'s description no longer says the whole template is replaced; each top-level field sent replaces the stored one. Needs the API release that gives every component an id (PGA-4200); before it, a component saved without an id cannot be addressed. A template saved before that release gets its ids the next time it is saved.

## 5.1.0 — 2026-10-27

### Changed

- `create_template`, `update_template`, `copy_template` and `import_template` answer with a summary of the saved template: its id, name, tags and draft state, how many pages and components it has, and anything else the API reports next to the template, such as warnings. The whole template could run to hundreds of thousands of characters, over a chat client's tool-output limit. Set `full_response` to `true` to get it, or read it with `get_template`.

## 5.0.1 — 2026-10-23

### Fixed

- The template builder tools answered 404 on the hosted server: their address was derived from `API_BASE_URL`, whose host does not route the builder path. `BUILDER_BASE_URL` now defaults to the in-cluster service, `http://pdf-api-main/api/mcp/builder`; stdio development outside the cluster sets it explicitly.

## 5.0.0 — 2026-10-22

Version 5 is the hosted PDF Generator API MCP server at `https://mcp.pdfgeneratorapi.com/mcp`. Clients connect with OAuth: the user signs in, chooses a workspace and grants permissions, with no token to create. It is not published as a package; see [the migration guide](docs/migrating-from-4.x.md).

### Breaking

- OAuth only. The server accepts access tokens issued by the PDF Generator API authorization server for this server, and nothing else: a JWT you created yourself, sent in the `Authorization` header, is refused with a `401` that tells the client where to sign in.
- `BEARER_TOKEN_JWT` is gone. stdio mode is for local development and reads `MCP_DEV_API_TOKEN`.
- The server no longer forwards the client's token to the API. It calls the API with short-lived credentials issued for the connection's grant.
- `createMcpServer(credentials?, onToolCall?)` and `executeApiTool(toolName, definition, args, upstreamAuth?, onUpstreamStatus?)` take credentials instead of a bearer token string.

### Added

- OAuth protected resource metadata (RFC 9728) at `/.well-known/oauth-protected-resource/mcp`, and `WWW-Authenticate` challenges that point clients to it.
- Permissions per connection: the tools a client sees follow the permissions the user granted, and a call outside them is answered with an `insufficient_scope` step-up challenge (`MCP_SCOPE_ENFORCEMENT`). The challenge names the permissions the connection already has plus the missing one, so signing in again keeps them all.
- Ended connections: when a connection was revoked or has expired, the next tool call is answered with a `401` challenge, so the client signs in again instead of reporting an error. A call already under way when the connection ended returns an error asking to send the request again.
- MCP protocol revision 2026-07-28, served without sessions, next to 2025-era clients, which keep their sessions. stdio serves both.
- Template builder tools: `get_builder_guide`, `list_builder_tools` and `run_builder_tool` let a client build and edit templates step by step with its own model, without spending the workspace's AI credits.
- Tools from the current API spec: `convert_pdf_to_image`, `store_document`, `generate_viewer_url`, `get_document_actions`, `get_document_signatures`, `get_document_versions`, `open_form_builder`, `open_form_builder_for_existing_form`, `get_template_library` and `get_template_library_item`.
- Form tools set every action: store, download, sign and send.
- The PDF Generator API icon in the server information.
- Rate limits per user (`MCP_REQUESTS_PER_MINUTE`, `MCP_INITIALIZE_PER_MINUTE`).
- `server.json`, which describes the hosted server for the official MCP Registry.

### Changed

- 2025-era sessions are bound to the user, client and organization that opened them.
- The per-request log line names the OAuth client, user, workspace and organization, and the builder tool a `run_builder_tool` call ran. It still never logs tokens or tool arguments.
- Tool fields that may be null use a single type, which more clients accept.
- The tool catalogue follows the current API spec.

### Fixed

- Binary API responses (PDFs, images) are returned intact instead of as mangled text.
- Arguments of tools whose request body is one of several shapes (`generate_document`, `open_editor`, the PDF tools and others) are validated again before the API is called.
- Form actions kept only the store action; they now keep every action and its description.

### Removed

- `smithery.yaml`. Smithery lists the hosted server from its URL.
- The JWT creation instructions from the README.

## 4.0.17

The last version that accepts a JWT you create yourself. It stays on the [`main`](https://github.com/pdfgeneratorapi/mcp-server/tree/main) branch for running your own server.
