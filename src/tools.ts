import type { McpToolDefinition } from './types.js';

/**
 * Map of tool definitions by name
 */
export const toolDefinitionMap: Map<string, McpToolDefinition> = new Map([

  ["get_status", {
    name: "get_status",
    description: `Returns service status / health`,
    inputSchema: {"type":"object","properties":{}},
    method: "get",
    pathTemplate: "/status",
    executionParameters: [],
    requestBodyContentType: undefined,
  }],
  ["add_watermark", {
    name: "add_watermark",
    description: `Adds a text or an image watermark to PDF document from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url","watermark"],"properties":{"file_url":{"description":"PDF file from remote URL to add the watermark to","type":"string"},"watermark":{"description":"Watermark configuration with image and/or text options","type":"object","properties":{"image":{"anyOf":[{"type":"object","required":["content_url"],"properties":{"content_url":{"description":"URL to a PNG, JPEG, WebP or AVIF image","type":"string"},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0},"scale":{"description":"Watermark image scale","type":"number","minimum":0.05,"maximum":1,"default":1}}},{"type":"object","required":["content_base64"],"properties":{"content_base64":{"description":"A PNG, JPEG, WebP or AVIF image as a base64 string","type":"string"},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0},"scale":{"description":"Watermark image scale","type":"number","minimum":0.05,"maximum":1,"default":1}}}]},"text":{"type":"object","required":["content"],"properties":{"content":{"description":"Watermark text","type":"string"},"color":{"description":"Watermark text color in hexadecimal format","type":"string","default":"#000000"},"size":{"description":"Watermark text font size in px","type":"integer","minimum":7,"maximum":80,"default":48},"opacity":{"description":"Watermark text opaxity","type":"number","minimum":0.1,"maximum":1,"default":0.5},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0}}}}},"output":{"description":"Returned document output","type":"string","enum":["file","base64","url"],"default":"base64"},"name":{"description":"File name of the returned document","type":"string","maxLength":128}}},{"type":"object","required":["file_base64","watermark"],"properties":{"file_base64":{"description":"PDF file from base64 string to add the watermark to","type":"string"},"watermark":{"description":"Watermark configuration with image and/or text options","type":"object","properties":{"image":{"anyOf":[{"type":"object","required":["content_url"],"properties":{"content_url":{"description":"URL to a PNG, JPEG, WebP or AVIF image","type":"string"},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0},"scale":{"description":"Watermark image scale","type":"number","minimum":0.05,"maximum":1,"default":1}}},{"type":"object","required":["content_base64"],"properties":{"content_base64":{"description":"A PNG, JPEG, WebP or AVIF image as a base64 string","type":"string"},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0},"scale":{"description":"Watermark image scale","type":"number","minimum":0.05,"maximum":1,"default":1}}}]},"text":{"type":"object","required":["content"],"properties":{"content":{"description":"Watermark text","type":"string"},"color":{"description":"Watermark text color in hexadecimal format","type":"string","default":"#000000"},"size":{"description":"Watermark text font size in px","type":"integer","minimum":7,"maximum":80,"default":48},"opacity":{"description":"Watermark text opaxity","type":"number","minimum":0.1,"maximum":1,"default":0.5},"position":{"description":"Watermark position","type":"string","enum":["top-left","top-center","top-right","left","center","right","bottom-left","bottom-center","bottom-right"],"default":"center"},"rotation":{"description":"Watermark rotation","type":"integer","minimum":-180,"maximum":180,"default":0}}}}},"output":{"description":"Returned document output","type":"string","enum":["file","base64","url"],"default":"base64"},"name":{"description":"File name of the returned document","type":"string","maxLength":128}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/watermark",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["encrypt_document", {
    name: "encrypt_document",
    description: `Encrypts a PDF document from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url","owner_password"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"owner_password":{"description":"An owner password to open the encrypted document","type":"string","maxLength":32},"user_password":{"description":"An user password to open the encrypted document","type":"string","maxLength":32},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}},{"type":"object","required":["file_base64","owner_password"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"owner_password":{"description":"An owner password to open the encrypted document","type":"string","maxLength":32},"user_password":{"description":"An user password to open the encrypted document","type":"string","maxLength":32},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/encrypt",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["decrypt_document", {
    name: "decrypt_document",
    description: `Decrypts an encrypted PDF document from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url","owner_password"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"owner_password":{"description":"An owner password to open the encrypted document","type":"string","maxLength":32},"user_password":{"description":"An user password to open the encrypted document","type":"string","maxLength":32},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}},{"type":"object","required":["file_base64","owner_password"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"owner_password":{"description":"An owner password to open the encrypted document","type":"string","maxLength":32},"user_password":{"description":"An user password to open the encrypted document","type":"string","maxLength":32},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/decrypt",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["optimize_document", {
    name: "optimize_document",
    description: `Optimizes the size of a PDF document from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/optimize",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["make_accessible", {
    name: "make_accessible",
    description: `Adds accessibility tags to a PDF document from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"options":{"type":"array","description":"The steps to run. Only the listed steps run; an empty list runs the defaults.","default":["clear_structure","embed_font","add_tags","set_language","set_title","set_display_doc_title","set_pdf_ua_standard"],"items":{"type":"string","x-enumDescriptions":{"clear_structure":"Removes the PDF's existing tags first.","clear_bookmarks":"Removes the bookmarks. Runs only with `clear_structure`.","embed_font":"Embeds every font.","add_missing_unicode":"Adds missing Unicode mappings to fonts.","add_tags":"Tags the content. Rebuilds any existing structure.","set_language":"Sets the language from `metadata.language`.","set_title":"Sets the title from `name`, or from the generated name without one.","set_display_doc_title":"Makes viewers show the title, not the file name.","set_pdf_ua_standard":"Marks the PDF as PDF/UA-1."},"enum":["clear_structure","clear_bookmarks","embed_font","add_missing_unicode","add_tags","set_language","set_title","set_display_doc_title","set_pdf_ua_standard"]}},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["base64","file","url","viewer"],"default":"base64"},"metadata":{"description":"Metadata object (optional)","type":"object","properties":{"author":{"description":"Document author","type":"string","maxLength":255},"language":{"description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","type":"string","default":"en"}}}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"options":{"type":"array","description":"The steps to run. Only the listed steps run; an empty list runs the defaults.","default":["clear_structure","embed_font","add_tags","set_language","set_title","set_display_doc_title","set_pdf_ua_standard"],"items":{"type":"string","x-enumDescriptions":{"clear_structure":"Removes the PDF's existing tags first.","clear_bookmarks":"Removes the bookmarks. Runs only with `clear_structure`.","embed_font":"Embeds every font.","add_missing_unicode":"Adds missing Unicode mappings to fonts.","add_tags":"Tags the content. Rebuilds any existing structure.","set_language":"Sets the language from `metadata.language`.","set_title":"Sets the title from `name`, or from the generated name without one.","set_display_doc_title":"Makes viewers show the title, not the file name.","set_pdf_ua_standard":"Marks the PDF as PDF/UA-1."},"enum":["clear_structure","clear_bookmarks","embed_font","add_missing_unicode","add_tags","set_language","set_title","set_display_doc_title","set_pdf_ua_standard"]}},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["base64","file","url","viewer"],"default":"base64"},"metadata":{"description":"Metadata object (optional)","type":"object","properties":{"author":{"description":"Document author","type":"string","maxLength":255},"language":{"description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","type":"string","default":"en"}}}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/make-accessible",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["sign_document", {
    name: "sign_document",
    description: `Seals a PDF document from base64 string or a remote URL with a digital signature (PAdES B-T) that carries a trusted RFC 3161 timestamp. This is the same seal the Document Viewer adds when a document is signed with Simple Electronic Signature. The signer's details are recorded in the signature itself.

**Visible signature:** The seal is invisible unless you send \`signature\`: a PNG image and a location on the page. The image then becomes the visible appearance of the signature, scaled to fit the box without distortion.

**Plan:** Requires the Simple Electronic Signature feature in your pricing plan, turned on in Document settings.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"Public HTTPS URL to a PDF document, up to 20 MB","type":"string","example":"https://example.com/document.pdf"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["base64","file"],"default":"base64"},"signer":{"type":["object","null"],"description":"The person the signature is recorded for. Leave it out, or send null, to sign as an unknown person.","properties":{"id_code":{"type":"string","maxLength":64,"description":"Signer's personal identification code","example":"38001085718"},"first_name":{"type":"string","maxLength":64,"description":"Signer's first name","example":"John"},"last_name":{"type":"string","maxLength":64,"description":"Signer's last name","example":"Doe"},"email":{"type":"string","format":"email","maxLength":120,"description":"Signer's email address","example":"john.doe@example.com"},"signature_id":{"type":"string","maxLength":128,"pattern":"^[^.]*$","description":"Name of the signature field, without periods. If the document has an empty signature field with this name, the signature fills it, and a `signature` image goes in that field's box. The image's `location` is still required, because its `page` must exist in the document and it places the image when the document has no field with this name. A field that is already signed is rejected. Left out, a unique name is generated.","example":"Signature_1"}}},"signature":{"description":"A PNG signature image to show on the page, from `image_url` or `image_base64`, and where it goes. Leave it out, or send null, for an invisible signature.","anyOf":[{"type":"object","required":["image_url","location"],"properties":{"image_url":{"type":"string","description":"Public HTTPS URL to a PNG image, up to 2 MB","example":"https://example.com/signature.png"},"location":{"type":"object","description":"Where the signature image goes. Positions are measured from the bottom-left corner of the page, the way PDF measures them. Keep the box inside the page; a part outside it is cut off.","required":["page","left","bottom"],"properties":{"page":{"type":"integer","minimum":1,"description":"Page number, starting from 1","example":1},"left":{"type":"number","minimum":0,"description":"Distance from the left edge of the page to the left edge of the image, in `unit`","example":2.5},"bottom":{"type":"number","minimum":0,"description":"Distance from the bottom edge of the page to the bottom edge of the image, in `unit`","example":3},"width":{"type":"number","exclusiveMinimum":0,"description":"Width of the image box, in `unit`. Left out, it follows `height` and the image's proportions; with both left out, the image is shown at 96 DPI.","example":5},"height":{"type":"number","exclusiveMinimum":0,"description":"Height of the image box, in `unit`. Left out, it follows `width` and the image's proportions. With both set, the image is fitted inside the box without distortion and centered.","example":2},"unit":{"type":"string","enum":["cm","in"],"default":"cm","description":"Unit of `left`, `bottom`, `width` and `height`"}}}}},{"type":"object","required":["image_base64","location"],"properties":{"image_base64":{"type":"string","description":"PNG image in base64 encoded string format, up to 2 MB"},"location":{"type":"object","description":"Where the signature image goes. Positions are measured from the bottom-left corner of the page, the way PDF measures them. Keep the box inside the page; a part outside it is cut off.","required":["page","left","bottom"],"properties":{"page":{"type":"integer","minimum":1,"description":"Page number, starting from 1","example":1},"left":{"type":"number","minimum":0,"description":"Distance from the left edge of the page to the left edge of the image, in `unit`","example":2.5},"bottom":{"type":"number","minimum":0,"description":"Distance from the bottom edge of the page to the bottom edge of the image, in `unit`","example":3},"width":{"type":"number","exclusiveMinimum":0,"description":"Width of the image box, in `unit`. Left out, it follows `height` and the image's proportions; with both left out, the image is shown at 96 DPI.","example":5},"height":{"type":"number","exclusiveMinimum":0,"description":"Height of the image box, in `unit`. Left out, it follows `width` and the image's proportions. With both set, the image is fitted inside the box without distortion and centered.","example":2},"unit":{"type":"string","enum":["cm","in"],"default":"cm","description":"Unit of `left`, `bottom`, `width` and `height`"}}}}},{"type":"null"}]}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format, up to 20 MB","type":"string"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128},"output":{"description":"Returned document output format","type":"string","enum":["base64","file"],"default":"base64"},"signer":{"type":["object","null"],"description":"The person the signature is recorded for. Leave it out, or send null, to sign as an unknown person.","properties":{"id_code":{"type":"string","maxLength":64,"description":"Signer's personal identification code","example":"38001085718"},"first_name":{"type":"string","maxLength":64,"description":"Signer's first name","example":"John"},"last_name":{"type":"string","maxLength":64,"description":"Signer's last name","example":"Doe"},"email":{"type":"string","format":"email","maxLength":120,"description":"Signer's email address","example":"john.doe@example.com"},"signature_id":{"type":"string","maxLength":128,"pattern":"^[^.]*$","description":"Name of the signature field, without periods. If the document has an empty signature field with this name, the signature fills it, and a `signature` image goes in that field's box. The image's `location` is still required, because its `page` must exist in the document and it places the image when the document has no field with this name. A field that is already signed is rejected. Left out, a unique name is generated.","example":"Signature_1"}}},"signature":{"description":"A PNG signature image to show on the page, from `image_url` or `image_base64`, and where it goes. Leave it out, or send null, for an invisible signature.","anyOf":[{"type":"object","required":["image_url","location"],"properties":{"image_url":{"type":"string","description":"Public HTTPS URL to a PNG image, up to 2 MB","example":"https://example.com/signature.png"},"location":{"type":"object","description":"Where the signature image goes. Positions are measured from the bottom-left corner of the page, the way PDF measures them. Keep the box inside the page; a part outside it is cut off.","required":["page","left","bottom"],"properties":{"page":{"type":"integer","minimum":1,"description":"Page number, starting from 1","example":1},"left":{"type":"number","minimum":0,"description":"Distance from the left edge of the page to the left edge of the image, in `unit`","example":2.5},"bottom":{"type":"number","minimum":0,"description":"Distance from the bottom edge of the page to the bottom edge of the image, in `unit`","example":3},"width":{"type":"number","exclusiveMinimum":0,"description":"Width of the image box, in `unit`. Left out, it follows `height` and the image's proportions; with both left out, the image is shown at 96 DPI.","example":5},"height":{"type":"number","exclusiveMinimum":0,"description":"Height of the image box, in `unit`. Left out, it follows `width` and the image's proportions. With both set, the image is fitted inside the box without distortion and centered.","example":2},"unit":{"type":"string","enum":["cm","in"],"default":"cm","description":"Unit of `left`, `bottom`, `width` and `height`"}}}}},{"type":"object","required":["image_base64","location"],"properties":{"image_base64":{"type":"string","description":"PNG image in base64 encoded string format, up to 2 MB"},"location":{"type":"object","description":"Where the signature image goes. Positions are measured from the bottom-left corner of the page, the way PDF measures them. Keep the box inside the page; a part outside it is cut off.","required":["page","left","bottom"],"properties":{"page":{"type":"integer","minimum":1,"description":"Page number, starting from 1","example":1},"left":{"type":"number","minimum":0,"description":"Distance from the left edge of the page to the left edge of the image, in `unit`","example":2.5},"bottom":{"type":"number","minimum":0,"description":"Distance from the bottom edge of the page to the bottom edge of the image, in `unit`","example":3},"width":{"type":"number","exclusiveMinimum":0,"description":"Width of the image box, in `unit`. Left out, it follows `height` and the image's proportions; with both left out, the image is shown at 96 DPI.","example":5},"height":{"type":"number","exclusiveMinimum":0,"description":"Height of the image box, in `unit`. Left out, it follows `width` and the image's proportions. With both set, the image is fitted inside the box without distortion and centered.","example":2},"unit":{"type":"string","enum":["cm","in"],"default":"cm","description":"Unit of `left`, `bottom`, `width` and `height`"}}}}},{"type":"null"}]}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/sign",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["validate_pdf_signatures", {
    name: "validate_pdf_signatures",
    description: `Reports on every digital signature a PDF document from a base64 string or a remote URL carries: who signed, when a timestamp authority attested it, whether the signed bytes are unchanged and whether the certificate chains to a trusted root. The report is the same one \`get_document_signatures\` returns for a stored document.

**Verdict:** Facts are reported separately from the verdict, because a reader and a validation library can disagree in both directions. \`status\` reduces them to one answer, worst case first.

**Cost:** Each request consumes one credit. A request that reports \`unavailable\` — signature validation not being enabled on the deployment — validates nothing and is not charged.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"Public HTTPS URL to a PDF document, up to 20 MB","type":"string","example":"https://example.com/document.pdf"}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format, up to 20 MB","type":"string"}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/signatures",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["extract_form_fields", {
    name: "extract_form_fields",
    description: `Extracts form fields and their metadata from a PDF document using base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"key_field":{"description":"Specifies which field is used to map the extract fields. If your document contains fields with the same name, then we suggest using the id field. Defaults to name.","type":"string","enum":["name","id"],"default":"name","example":"name"}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"key_field":{"description":"Specifies which field is used to map the extract fields. If your document contains fields with the same name, then we suggest using the id field. Defaults to name.","type":"string","enum":["name","id"],"default":"name","example":"name"}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/form/fields",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["fill_form_fields", {
    name: "fill_form_fields",
    description: `Fills form fields in a PDF document with provided data from base64 string or a remote URL.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url","data"],"properties":{"file_url":{"description":"Public URL to a PDF document","type":"string","example":"https://example.com/document.pdf"},"data":{"description":"Form field data to fill in the PDF","type":"object","example":{"firstName":"John","lastName":"Doe","email":"john.doe@example.com"}},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128}}},{"type":"object","required":["file_base64","data"],"properties":{"file_base64":{"description":"PDF document in base64 encoded string format","type":"string"},"data":{"description":"Form field data to fill in the PDF","type":"object","example":{"firstName":"John","lastName":"Doe","email":"john.doe@example.com"}},"output":{"description":"Returned document output format","type":"string","enum":["file","base64","url"],"default":"base64"},"name":{"description":"Name for the PDF file","type":"string","maxLength":128}}}],"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/pdfservices/form/fill",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_templates", {
    name: "get_templates",
    description: `Returns a list of templates available for the authenticated workspace`,
    inputSchema: {"type":"object","properties":{"name":{"type":"string","description":"Filter template by name"},"tags":{"type":"string","description":"Filter template by tags"},"access":{"type":"string","enum":["private","organization",""],"default":"","description":"Filter template by access type. No values returns all templates. private - returns only private templates, organization - returns only organization templates."},"page":{"type":"number","default":1,"description":"Pagination: page to return"},"per_page":{"type":"number","default":15,"description":"Pagination: How many records to return per page"},"order_by":{"type":"string","enum":["id","name","is_draft","created_at","updated_at"],"default":"updated_at","description":"Field to sort the templates by. Ignored when `name` or `tags` is set."},"order_direction":{"type":"string","enum":["asc","desc"],"default":"desc","description":"Sort direction. Ignored when `name` or `tags` is set."},"search":{"type":"string","description":"Returns templates whose ID, name, tags, creation date or modification date contains the search value. Ignored when `name` or `tags` is set."}}},
    method: "get",
    pathTemplate: "/templates",
    executionParameters: [{"name":"name","in":"query"},{"name":"tags","in":"query"},{"name":"access","in":"query"},{"name":"page","in":"query"},{"name":"per_page","in":"query"},{"name":"order_by","in":"query"},{"name":"order_direction","in":"query"},{"name":"search","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["create_template", {
    name: "create_template",
    description: `Creates a new template. If template configuration is not specified in the request body then an empty template is created. Template is placed to the workspace specified in authentication params. Template configuration must be sent in the request body.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"Template configuration. Use `get_template_schema` to see the detailed payload structure.","type":"object","required":["name"],"properties":{"name":{"type":"string","description":"Template name","minLength":1,"maxLength":120},"tags":{"type":"array","items":{"type":"string"},"description":"A list of tags assigned to a template"},"isDraft":{"type":"boolean","description":"Indicates if the template is a draft or published."},"layout":{"type":"object","description":"Defines template layout (e.g page format, margins). A layout needs a format, an orientation and margins with all four sides.","required":["format","orientation","margins"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size. For any other size, use custom with width and height."},"width":{"type":"number","description":"Page width in units. Left out, it is the format's width; send it with a custom format."},"height":{"type":"number","description":"Page height in units. Left out, it is the format's height; send it with a custom format."},"unit":{"type":"string","description":"Measure unit","enum":["cm","in"],"default":"cm"},"orientation":{"type":"string","description":"Page orientation","enum":["portrait","landscape"]},"rotation":{"type":"integer","description":"Page rotation in degrees","enum":[0,90,180,270]},"margins":{"description":"Page margins in units, all four sides","type":"object","required":["top","right","bottom","left"],"properties":{"top":{"type":"number","description":"Top margin in units"},"right":{"type":"number","description":"Right margin in units"},"bottom":{"type":"number","description":"Bottom margin in units"},"left":{"type":"number","description":"Left margin in units"}}},"repeatLayout":{"description":"Defines page size if layout is repeated on the page e.g sheet labels","type":["object","null"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size"},"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"}}},"emptyLabels":{"description":"Specifies how many blank lables to add to sheet label.","type":"integer","default":0}}},"pages":{"type":"array","description":"Defines page or label size, margins and components on page or label","items":{"type":"object","properties":{"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"},"margins":{"type":"object","description":"The page's right and bottom margins. Its top and left margins are the layout's.","properties":{"right":{"type":"number","description":"Page or label margin from right"},"bottom":{"type":"number","description":"Page or label margin from bottom"}}},"border":{"type":"boolean","description":"Stored for older templates. It draws nothing.","default":false},"components":{"type":"array","description":"The page's components. The fields of each depend on its cls; `get_template_schema` lists them.","items":{"type":"object"}},"layout":{"description":"Defines page specific layout which can differ from the main template layout (e.g page format, margins). A page without one may have an empty array, as older templates store it.","oneOf":[{"type":["object","null"]},{"type":"array","items":{}}]},"conditionalFormats":{"type":"array","items":{"type":"object"}},"backgroundImage":{"type":["string","null"],"description":"The page's background image: an image URL, a data URI or a {data field} placeholder, PNG, JPEG, GIF, WebP, AVIF or SVG. It is drawn over the background color and under everything else on the page, as backgroundImageFit says. A template with a background PDF does not draw it. Empty or null for none."},"backgroundColor":{"type":["string","null"],"description":"The page's background color in hex color code, #RRGGBB or #RGB, or with an alpha, #RRGGBBAA, #RGBA or rgba(r, g, b, a); a translucent one is lighter, the white of the paper showing through. It fills every sheet the page runs onto, edge to edge, under everything on it, the background image included; on a sheet of labels it fills each label. A template with a background PDF is not filled. Empty or null for none.","pattern":"^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[rR][gG][bB][aA]?\\(\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*(,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*)?\\))?$"},"backgroundImageFit":{"type":["string","null"],"description":"How the background image covers the page, centred: `stretch`, stretched to the page, as when none is set; `contain`, fitted inside the page, keeping its proportions; `cover`, filling the page, keeping its proportions, with what overflows cut off. Null for stretch.","enum":["stretch","contain","cover",null]}}}},"dataSettings":{"type":"object","description":"Defines filter and sort option for root data set.","properties":{"sortBy":{"type":"array","items":{"type":"object"}},"filterBy":{"type":"array","items":{"type":"object"}},"transform":{"type":"array","items":{"type":"object"}}}},"editor":{"type":"object","description":"Configuration preferences for the editor","properties":{"heightMultiplier":{"type":"number"}}},"fontSubsetting":{"type":"boolean","description":"If font-subsetting is applied to document when generated","default":false},"barcodeAsImage":{"type":"boolean","description":"Defines if barcodes are rendered as raster images instead of vector graphics.","default":false}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/templates",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_template_schema", {
    name: "get_template_schema",
    description: `Returns Template JSON Schema which defines the structure of the Template Definition.`,
    inputSchema: {"type":"object","properties":{}},
    method: "get",
    pathTemplate: "/templates/schema",
    executionParameters: [],
    requestBodyContentType: undefined,
  }],
  ["import_template", {
    name: "import_template",
    description: `Creates a template from existing PDF`,
    inputSchema: {"type":"object","properties":{"requestBody":{"oneOf":[{"type":"object","required":["file_url","template"],"properties":{"template":{"description":"Template configuration with name","type":"object","required":["name"],"properties":{"name":{"type":"string","description":"Template name","example":"Invoice template"}}},"file_url":{"description":"PDF file from remote URL to import","type":"string"}}},{"type":"object","required":["file_base64","template"],"properties":{"template":{"description":"Template configuration with name","type":"object","required":["name"],"properties":{"name":{"type":"string","description":"Template name","example":"Invoice template"}}},"file_base64":{"description":"PDF file from base64 string to import","type":"string"}}}],"description":"Import a PDF via URL or base64 string as template"}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/templates/import",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["validate_template", {
    name: "validate_template",
    description: `Validates if the provided template configuration matches the template JSON schema.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"Template configuration. Use `get_template_schema` to see the detailed payload structure.","type":"object","required":["name"],"properties":{"name":{"type":"string","description":"Template name","minLength":1,"maxLength":120},"tags":{"type":"array","items":{"type":"string"},"description":"A list of tags assigned to a template"},"isDraft":{"type":"boolean","description":"Indicates if the template is a draft or published."},"layout":{"type":"object","description":"Defines template layout (e.g page format, margins). A layout needs a format, an orientation and margins with all four sides.","required":["format","orientation","margins"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size. For any other size, use custom with width and height."},"width":{"type":"number","description":"Page width in units. Left out, it is the format's width; send it with a custom format."},"height":{"type":"number","description":"Page height in units. Left out, it is the format's height; send it with a custom format."},"unit":{"type":"string","description":"Measure unit","enum":["cm","in"],"default":"cm"},"orientation":{"type":"string","description":"Page orientation","enum":["portrait","landscape"]},"rotation":{"type":"integer","description":"Page rotation in degrees","enum":[0,90,180,270]},"margins":{"description":"Page margins in units, all four sides","type":"object","required":["top","right","bottom","left"],"properties":{"top":{"type":"number","description":"Top margin in units"},"right":{"type":"number","description":"Right margin in units"},"bottom":{"type":"number","description":"Bottom margin in units"},"left":{"type":"number","description":"Left margin in units"}}},"repeatLayout":{"description":"Defines page size if layout is repeated on the page e.g sheet labels","type":["object","null"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size"},"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"}}},"emptyLabels":{"description":"Specifies how many blank lables to add to sheet label.","type":"integer","default":0}}},"pages":{"type":"array","description":"Defines page or label size, margins and components on page or label","items":{"type":"object","properties":{"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"},"margins":{"type":"object","description":"The page's right and bottom margins. Its top and left margins are the layout's.","properties":{"right":{"type":"number","description":"Page or label margin from right"},"bottom":{"type":"number","description":"Page or label margin from bottom"}}},"border":{"type":"boolean","description":"Stored for older templates. It draws nothing.","default":false},"components":{"type":"array","description":"The page's components. The fields of each depend on its cls; `get_template_schema` lists them.","items":{"type":"object"}},"layout":{"description":"Defines page specific layout which can differ from the main template layout (e.g page format, margins). A page without one may have an empty array, as older templates store it.","oneOf":[{"type":["object","null"]},{"type":"array","items":{}}]},"conditionalFormats":{"type":"array","items":{"type":"object"}},"backgroundImage":{"type":["string","null"],"description":"The page's background image: an image URL, a data URI or a {data field} placeholder, PNG, JPEG, GIF, WebP, AVIF or SVG. It is drawn over the background color and under everything else on the page, as backgroundImageFit says. A template with a background PDF does not draw it. Empty or null for none."},"backgroundColor":{"type":["string","null"],"description":"The page's background color in hex color code, #RRGGBB or #RGB, or with an alpha, #RRGGBBAA, #RGBA or rgba(r, g, b, a); a translucent one is lighter, the white of the paper showing through. It fills every sheet the page runs onto, edge to edge, under everything on it, the background image included; on a sheet of labels it fills each label. A template with a background PDF is not filled. Empty or null for none.","pattern":"^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[rR][gG][bB][aA]?\\(\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*(,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*)?\\))?$"},"backgroundImageFit":{"type":["string","null"],"description":"How the background image covers the page, centred: `stretch`, stretched to the page, as when none is set; `contain`, fitted inside the page, keeping its proportions; `cover`, filling the page, keeping its proportions, with what overflows cut off. Null for stretch.","enum":["stretch","contain","cover",null]}}}},"dataSettings":{"type":"object","description":"Defines filter and sort option for root data set.","properties":{"sortBy":{"type":"array","items":{"type":"object"}},"filterBy":{"type":"array","items":{"type":"object"}},"transform":{"type":"array","items":{"type":"object"}}}},"editor":{"type":"object","description":"Configuration preferences for the editor","properties":{"heightMultiplier":{"type":"number"}}},"fontSubsetting":{"type":"boolean","description":"If font-subsetting is applied to document when generated","default":false},"barcodeAsImage":{"type":"boolean","description":"Defines if barcodes are rendered as raster images instead of vector graphics.","default":false}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/templates/validate",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["measure_text", {
    name: "measure_text",
    description: `Lays out up to 20 texts the way a template's text components draw them and returns, for each, its width on one line, the lines it breaks into at the given width and its height, so a text box can be sized before the template is rendered. Font sizes are in pixels; widths and heights are in \`unit\`. A text is measured as given: \`{placeholders}\` are not filled in. A text containing HTML is measured for its height only, the height the template's layout gives it; its \`width\`, \`lines\` and \`line_count\` are \`null\`.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["texts"],"properties":{"unit":{"type":"string","description":"The unit of every width and height, given and returned.","enum":["cm","in"],"default":"cm"},"texts":{"type":"array","description":"The texts to measure, at most 20.","minItems":1,"maxItems":20,"items":{"type":"object","required":["text","width","fontSize"],"properties":{"text":{"type":"string","description":"The text, as it will be printed.","minLength":1,"maxLength":10000,"example":"Thank you for your order"},"width":{"type":"number","description":"The width of the text box, without padding or border, in `unit`.","exclusiveMinimum":0,"example":5.6},"fontSize":{"type":"integer","description":"The font size in pixels, as a text component's `fontSize`.","minimum":1,"maximum":500,"example":12},"fontFamily":{"type":"string","description":"A font `id` from `GET /fonts`.","default":"opensans"},"fontType":{"type":"array","description":"The font styles that change the text's width.","items":{"type":"string","enum":["bold","italic"]}},"lineHeight":{"type":"number","description":"The line height relative to the font size, as a text component's `lineHeight`.","exclusiveMinimum":0,"maximum":10,"default":1.15},"letterSpacing":{"type":"number","description":"The space added between characters, in pixels, as a text component's `letterSpacing`; a negative value tightens them. The width, lines and height include it.","minimum":-10,"maximum":100,"default":0}}}}},"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/templates/measure-text",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_template", {
    name: "get_template",
    description: `Returns template configuration`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"images":{"type":"string","enum":["include","omit"],"default":"include","description":"`omit` replaces every file embedded in the definition with a short marker naming its type and size, such as `[omitted: image/png, 48 KB]`: an image given as a data URI (a component's `value`, a page's `backgroundImage`, an entry of `resources`) and the `backgroundPdf`. The rest of the definition is unchanged. A definition that still carries a marker cannot be saved: read the template with its images to change it, or change it with the template builder. `include`, the default, returns the definition whole.\n"}},"required":["templateId"]},
    method: "get",
    pathTemplate: "/templates/{templateId}",
    executionParameters: [{"name":"templateId","in":"path"},{"name":"images","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["update_template", {
    name: "update_template",
    description: `Updates template configuration. Each top-level field sent (name, layout, pages and the rest) replaces the stored one, so pages must be complete, with every component. A field left out keeps its stored value, the name included, so a setting can be changed on its own. To change, add or remove a few components without sending the rest of the template, use run_builder_tool (patch_component, add_component, remove_component) with the component ids from list_components.`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"requestBody":{"description":"The template configuration to change. Each top-level field sent replaces the stored one, and a field left out, the name included, keeps its stored value. Use `get_template_schema` to see the detailed payload structure.","type":"object","properties":{"name":{"type":"string","description":"Template name","minLength":1,"maxLength":120},"tags":{"type":"array","items":{"type":"string"},"description":"A list of tags assigned to a template"},"isDraft":{"type":"boolean","description":"Indicates if the template is a draft or published."},"layout":{"type":"object","description":"Defines template layout (e.g page format, margins). A layout needs a format, an orientation and margins with all four sides.","required":["format","orientation","margins"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size. For any other size, use custom with width and height."},"width":{"type":"number","description":"Page width in units. Left out, it is the format's width; send it with a custom format."},"height":{"type":"number","description":"Page height in units. Left out, it is the format's height; send it with a custom format."},"unit":{"type":"string","description":"Measure unit","enum":["cm","in"],"default":"cm"},"orientation":{"type":"string","description":"Page orientation","enum":["portrait","landscape"]},"rotation":{"type":"integer","description":"Page rotation in degrees","enum":[0,90,180,270]},"margins":{"description":"Page margins in units, all four sides","type":"object","required":["top","right","bottom","left"],"properties":{"top":{"type":"number","description":"Top margin in units"},"right":{"type":"number","description":"Right margin in units"},"bottom":{"type":"number","description":"Bottom margin in units"},"left":{"type":"number","description":"Left margin in units"}}},"repeatLayout":{"description":"Defines page size if layout is repeated on the page e.g sheet labels","type":["object","null"],"properties":{"format":{"type":"string","enum":["A2","A3","A4","A5","letter","custom","label"],"description":"Defines template page size"},"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"}}},"emptyLabels":{"description":"Specifies how many blank lables to add to sheet label.","type":"integer","default":0}}},"pages":{"type":"array","description":"Defines page or label size, margins and components on page or label","items":{"type":"object","properties":{"width":{"type":"number","description":"Page width in units"},"height":{"type":"number","description":"Page height in units"},"margins":{"type":"object","description":"The page's right and bottom margins. Its top and left margins are the layout's.","properties":{"right":{"type":"number","description":"Page or label margin from right"},"bottom":{"type":"number","description":"Page or label margin from bottom"}}},"border":{"type":"boolean","description":"Stored for older templates. It draws nothing.","default":false},"components":{"type":"array","description":"The page's components. The fields of each depend on its cls; `get_template_schema` lists them.","items":{"type":"object"}},"layout":{"description":"Defines page specific layout which can differ from the main template layout (e.g page format, margins). A page without one may have an empty array, as older templates store it.","oneOf":[{"type":["object","null"]},{"type":"array","items":{}}]},"conditionalFormats":{"type":"array","items":{"type":"object"}},"backgroundImage":{"type":["string","null"],"description":"The page's background image: an image URL, a data URI or a {data field} placeholder, PNG, JPEG, GIF, WebP, AVIF or SVG. It is drawn over the background color and under everything else on the page, as backgroundImageFit says. A template with a background PDF does not draw it. Empty or null for none."},"backgroundColor":{"type":["string","null"],"description":"The page's background color in hex color code, #RRGGBB or #RGB, or with an alpha, #RRGGBBAA, #RGBA or rgba(r, g, b, a); a translucent one is lighter, the white of the paper showing through. It fills every sheet the page runs onto, edge to edge, under everything on it, the background image included; on a sheet of labels it fills each label. A template with a background PDF is not filled. Empty or null for none.","pattern":"^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[rR][gG][bB][aA]?\\(\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*(,\\s*(\\d+(\\.\\d+)?|\\.\\d+)%?\\s*)?\\))?$"},"backgroundImageFit":{"type":["string","null"],"description":"How the background image covers the page, centred: `stretch`, stretched to the page, as when none is set; `contain`, fitted inside the page, keeping its proportions; `cover`, filling the page, keeping its proportions, with what overflows cut off. Null for stretch.","enum":["stretch","contain","cover",null]}}}},"dataSettings":{"type":"object","description":"Defines filter and sort option for root data set.","properties":{"sortBy":{"type":"array","items":{"type":"object"}},"filterBy":{"type":"array","items":{"type":"object"}},"transform":{"type":"array","items":{"type":"object"}}}},"editor":{"type":"object","description":"Configuration preferences for the editor","properties":{"heightMultiplier":{"type":"number"}}},"fontSubsetting":{"type":"boolean","description":"If font-subsetting is applied to document when generated","default":false},"barcodeAsImage":{"type":"boolean","description":"Defines if barcodes are rendered as raster images instead of vector graphics.","default":false}}}},"required":["templateId","requestBody"]},
    method: "put",
    pathTemplate: "/templates/{templateId}",
    executionParameters: [{"name":"templateId","in":"path"}],
    requestBodyContentType: "application/json",
  }],
  ["delete_template", {
    name: "delete_template",
    description: `Deletes the template from workspace`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"}},"required":["templateId"]},
    method: "delete",
    pathTemplate: "/templates/{templateId}",
    executionParameters: [{"name":"templateId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["get_template_data", {
    name: "get_template_data",
    description: `Returns all data fields used in the template. Returns structured JSON data that can be used to check which data fields are used in template or autogenerate sample data.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"}},"required":["templateId"]},
    method: "get",
    pathTemplate: "/templates/{templateId}/data",
    executionParameters: [{"name":"templateId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["copy_template", {
    name: "copy_template",
    description: `Creates a copy of a template to the workspace specified in authentication parameters.`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"requestBody":{"type":"object","properties":{"name":{"description":"Name for the copied template. If name is not specified then the original name is used.","type":"string","maxLength":120}},"description":"The JSON request body."}},"required":["templateId"]},
    method: "post",
    pathTemplate: "/templates/{templateId}/copy",
    executionParameters: [{"name":"templateId","in":"path"}],
    requestBodyContentType: "application/json",
  }],
  ["open_editor", {
    name: "open_editor",
    description: `Returns an unique URL which you can use to redirect your user to the editor from your application or use the generated URL as iframe source to show the editor within your application.
When using iframe, make sure that your browser allows third-party cookies.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"requestBody":{"type":"object","properties":{"data":{"description":"Data used to preview the template in the editor. This can be an object, an array of objects, a public URL returning JSON, or a JSON-encoded string.","oneOf":[{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},{"type":"array","description":"JSON data used to replace data fields in the template","items":{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},"example":[{"id":123,"name":"John Smith","birthdate":"2000-05-12","role":"Developer"},{"id":123,"name":"Jane Doe","birthdate":"1999-03-12","role":"Manager"}]},{"type":"string","description":"Public URL that returns the JSON data, or the JSON data encoded as a string (URL-encoding is also accepted).","example":"https://example.com/invoice-data.json"}]},"language":{"type":"string","enum":["en","et","cs","sk","ru","de","ja","pt"],"description":"Specify the editor UI language. Defaults to organization editor language."}},"description":"The JSON request body."}},"required":["templateId","requestBody"]},
    method: "post",
    pathTemplate: "/templates/{templateId}/editor",
    executionParameters: [{"name":"templateId","in":"path"}],
    requestBodyContentType: "application/json",
  }],
  ["list_template_versions", {
    name: "list_template_versions",
    description: `Returns a paginated list of template versions for the specified template.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"per_page":{"type":"number","description":"Number of items per page."},"page":{"type":"number","description":"Page number to return."}},"required":["templateId"]},
    method: "get",
    pathTemplate: "/templates/{templateId}/versions",
    executionParameters: [{"name":"templateId","in":"path"},{"name":"per_page","in":"query"},{"name":"page","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_template_version", {
    name: "get_template_version",
    description: `Returns the template definition of the specified version.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"templateVersion":{"type":"number","description":"Unique ID of the template version."},"images":{"type":"string","enum":["include","omit"],"default":"include","description":"`omit` replaces every file embedded in the definition with a short marker naming its type and size, such as `[omitted: image/png, 48 KB]`: an image given as a data URI (a component's `value`, a page's `backgroundImage`, an entry of `resources`) and the `backgroundPdf`. The rest of the definition is unchanged. A definition that still carries a marker cannot be saved: read the template with its images to change it, or change it with the template builder. `include`, the default, returns the definition whole.\n"}},"required":["templateId","templateVersion"]},
    method: "get",
    pathTemplate: "/templates/{templateId}/versions/{templateVersion}",
    executionParameters: [{"name":"templateId","in":"path"},{"name":"templateVersion","in":"path"},{"name":"images","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["delete_template_version", {
    name: "delete_template_version",
    description: `Deletes the specified template version.
Production versions cannot be deleted.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"templateVersion":{"type":"number","description":"Unique ID of the template version."}},"required":["templateId","templateVersion"]},
    method: "delete",
    pathTemplate: "/templates/{templateId}/versions/{templateVersion}",
    executionParameters: [{"name":"templateId","in":"path"},{"name":"templateVersion","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["promote_template_version", {
    name: "promote_template_version",
    description: `Promotes the specified template version to production.
Only one version can be production at a time.
`,
    inputSchema: {"type":"object","properties":{"templateId":{"type":"number","description":"Template unique identifier"},"templateVersion":{"type":"number","description":"Unique ID of the template version."}},"required":["templateId","templateVersion"]},
    method: "put",
    pathTemplate: "/templates/{templateId}/versions/{templateVersion}/promote",
    executionParameters: [{"name":"templateId","in":"path"},{"name":"templateVersion","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["get_documents", {
    name: "get_documents",
    description: `Returns a list of generated documents created by authorized workspace and stored in PDF Generator API. If master user is specified as workspace in JWT then all documents created in the organization are returned. NB! This endpoint returns only documents generated using the output=url option.`,
    inputSchema: {"type":"object","properties":{"template_id":{"type":"number","description":"Template unique identifier"},"start_date":{"type":"string","description":"Start date. Format: Y-m-d H:i:s"},"end_date":{"type":"string","description":"End date. Format: Y-m-d H:i:s. Defaults to current timestamp"},"page":{"type":"number","default":1,"description":"Pagination: page to return"},"per_page":{"type":"number","default":15,"description":"Pagination: How many records to return per page"},"search":{"type":"string","description":"Returns documents whose name contains the search value. A numeric value also matches the template ID."},"format":{"type":"string","enum":["pdf","html"],"description":"Returns only documents in this format"}}},
    method: "get",
    pathTemplate: "/documents",
    executionParameters: [{"name":"template_id","in":"query"},{"name":"start_date","in":"query"},{"name":"end_date","in":"query"},{"name":"page","in":"query"},{"name":"per_page","in":"query"},{"name":"search","in":"query"},{"name":"format","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_document", {
    name: "get_document",
    description: `Returns document stored in the Document Storage`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"}},"required":["publicId"]},
    method: "get",
    pathTemplate: "/documents/{publicId}",
    executionParameters: [{"name":"publicId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["delete_document", {
    name: "delete_document",
    description: `Delete document from the Document Storage`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"}},"required":["publicId"]},
    method: "delete",
    pathTemplate: "/documents/{publicId}",
    executionParameters: [{"name":"publicId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["generate_document", {
    name: "generate_document",
    description: `Merges template with data and returns base64 encoded document or a public URL to a document. NB! When the public URL option is used, the document is stored for 30 days and automatically deleted.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","properties":{"template":{"type":"object","description":"Template id, version id and data","properties":{"id":{"oneOf":[{"type":"number"},{"type":"string"}],"description":"Template ID or Public template ID"},"version_id":{"type":"number","description":"Template version ID"},"data":{"description":"Data used to generate the document. This can be an object, an array of objects, a public URL returning JSON, or a JSON-encoded string.","oneOf":[{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},{"type":"array","description":"JSON data used to replace data fields in the template","items":{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},"example":[{"id":123,"name":"John Smith","birthdate":"2000-05-12","role":"Developer"},{"id":123,"name":"Jane Doe","birthdate":"1999-03-12","role":"Manager"}]},{"type":"string","description":"Public URL that returns the JSON data, or the JSON data encoded as a string (URL-encoding is also accepted).","example":"https://example.com/invoice-data.json"}]}}},"format":{"description":"Document format.","type":"string","enum":["pdf","html"],"default":"pdf","example":"pdf"},"output":{"description":"Response format. When the \"file\" option is used the API returns the file inline. With the \"url\" and \"viewer\" option, the document is stored for 30 days and automatically deleted.","type":"string","enum":["base64","url","file","viewer"],"default":"base64"},"name":{"type":"string","description":"Generated document name (optional)","default":"","maxLength":255},"testing":{"type":"boolean","description":"When set to true the generation is not counted as merge (monthly usage), but a large PREVIEW stamp is added.","default":false},"make_accessible":{"type":"boolean","description":"Enables semantic document tagging. When enabled, a separate Make Accessible action is executed, which consumes additional credits. PDF output only; not applied when `testing` is true.","default":false,"example":false},"print":{"type":"boolean","description":"When set to true, the PDF opens the print dialog when it is opened in a viewer.","default":false,"example":false},"empty_labels":{"type":"integer","minimum":0,"description":"Number of label positions to leave empty at the start of the first sheet. Only applies to label templates.","default":0,"example":0},"attachments":{"type":"array","description":"Files embedded into the generated PDF as attachments. Only PDF and XML files are accepted.","items":{"type":"object","required":["name","content"],"properties":{"name":{"type":"string","maxLength":255,"description":"File name, must end with `.pdf` or `.xml`","example":"invoice.xml"},"content":{"type":"string","format":"byte","description":"Base64 encoded file content","example":"PD94bWwgdmVyc2lvbj0iMS4wIj8+PGludm9pY2UvPg=="}}}},"metadata":{"type":"object","description":"Metadata object (optional)","properties":{"author":{"type":"string","description":"Document author","default":"Organization name","maxLength":255},"language":{"type":"string","description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","default":"en"}}},"display_mode":{"type":["object","null"],"description":"How a PDF viewer opens the document (optional). Applies to PDF output. A value left out takes the default listed for it, as a document generated without `display_mode` does; `null` is the same as leaving `display_mode` out.","additionalProperties":false,"properties":{"zoom":{"type":"string","description":"Initial zoom. Left out, it is `fullwidth`, not the value named `default`.\n* `fullpage` - Fits the whole page in the window\n* `fullwidth` - Fits the page width to the window\n* `real` - Actual size (100%)\n* `default` - Leaves the zoom to the viewer: the PDF gets no open action, which some e-invoice validators require. Send it to get that; a Factur-X e-invoice always gets it.\n","enum":["fullpage","fullwidth","real","default"],"default":"fullwidth","example":"fullwidth"},"layout":{"type":"string","description":"Page layout\n* `SinglePage` - One page at a time\n* `OneColumn` - Pages in one continuous column\n* `TwoColumnLeft` - Pages in two columns, odd-numbered pages on the left\n* `TwoColumnRight` - Pages in two columns, odd-numbered pages on the right\n","enum":["SinglePage","OneColumn","TwoColumnLeft","TwoColumnRight"],"default":"SinglePage","example":"SinglePage"},"mode":{"type":"string","description":"Panel shown when the document opens\n* `UseNone` - No panel\n* `UseOutlines` - Document outline (bookmarks)\n* `UseThumbs` - Page thumbnails\n* `FullScreen` - Full-screen mode, without menu bar or window controls\n","enum":["UseNone","UseOutlines","UseThumbs","FullScreen"],"default":"UseNone","example":"UseNone"}}}},"description":"Request parameters, including template id, data and formats."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/documents/generate",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["generate_document_async", {
    name: "generate_document_async",
    description: `Merges template with data as asynchronous job and makes POST request to callback URL defined in the request. Request uses the same format as response of synchronous generation endpoint.
The job id is also added to the callback request as header PDF-API-Job-Id

*Example response from callback URL:*
\`\`\`
{
  "response": "https://us1.pdfgeneratorapi.com/share/12821/VBERi0xLjcKJeLjz9MKNyAwIG9i",
  "meta": {
    "name": "a2bd25b8921f3dc7a440fd7f427f90a4.pdf",
    "display_name": "a2bd25b8921f3dc7a440fd7f427f90a4",
    "encoding": "binary",
    "content-type": "application/pdf"
  }
}
\`\`\`
`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["callback"],"properties":{"template":{"type":"object","description":"Template id, version id and data","properties":{"id":{"oneOf":[{"type":"number"},{"type":"string"}],"description":"Template ID or Public template ID"},"version_id":{"type":"number","description":"Template version ID"},"data":{"description":"Data used to generate the document. This can be an object, an array of objects, a public URL returning JSON, or a JSON-encoded string.","oneOf":[{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},{"type":"array","description":"JSON data used to replace data fields in the template","items":{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},"example":[{"id":123,"name":"John Smith","birthdate":"2000-05-12","role":"Developer"},{"id":123,"name":"Jane Doe","birthdate":"1999-03-12","role":"Manager"}]},{"type":"string","description":"Public URL that returns the JSON data, or the JSON data encoded as a string (URL-encoding is also accepted).","example":"https://example.com/invoice-data.json"}]}}},"callback":{"type":"object","required":["url"],"description":"Callback URL and optional headers","properties":{"url":{"type":"string","description":"Public HTTPS callback URL that is used to make a POST request when the document is generated.","pattern":"^https://","example":"https://example.org/document-callback"},"headers":{"type":"object","description":"A key-value pairs of header values sent with the POST request.","example":{"Content-type":"application/json","Custom-header":"ABCDE12345678"}}}},"format":{"description":"Document format.","type":"string","enum":["pdf","html"],"default":"pdf","example":"pdf"},"output":{"description":"The generated document is returned as base64 string or URL which is stored for 30 days and automatically deleted.","type":"string","enum":["base64","url","viewer"],"default":"base64"},"name":{"type":"string","description":"Generated document name (optional)","default":"","maxLength":255},"testing":{"type":"boolean","description":"When set to true the generation is not counted as merge (monthly usage), but a large PREVIEW stamp is added.","default":false},"make_accessible":{"type":"boolean","description":"Enables semantic document tagging. When enabled, a separate Make Accessible action is executed, which consumes additional credits. PDF output only; not applied when `testing` is true.","default":false,"example":false},"print":{"type":"boolean","description":"When set to true, the PDF opens the print dialog when it is opened in a viewer.","default":false,"example":false},"empty_labels":{"type":"integer","minimum":0,"description":"Number of label positions to leave empty at the start of the first sheet. Only applies to label templates.","default":0,"example":0},"attachments":{"type":"array","description":"Files embedded into the generated PDF as attachments. Only PDF and XML files are accepted.","items":{"type":"object","required":["name","content"],"properties":{"name":{"type":"string","maxLength":255,"description":"File name, must end with `.pdf` or `.xml`","example":"invoice.xml"},"content":{"type":"string","format":"byte","description":"Base64 encoded file content","example":"PD94bWwgdmVyc2lvbj0iMS4wIj8+PGludm9pY2UvPg=="}}}},"metadata":{"type":"object","description":"Metadata object (optional)","properties":{"author":{"type":"string","description":"Document author","default":"Organization name","maxLength":255},"language":{"type":"string","description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","default":"en"}}},"display_mode":{"type":["object","null"],"description":"How a PDF viewer opens the document (optional). Applies to PDF output. A value left out takes the default listed for it, as a document generated without `display_mode` does; `null` is the same as leaving `display_mode` out.","additionalProperties":false,"properties":{"zoom":{"type":"string","description":"Initial zoom. Left out, it is `fullwidth`, not the value named `default`.\n* `fullpage` - Fits the whole page in the window\n* `fullwidth` - Fits the page width to the window\n* `real` - Actual size (100%)\n* `default` - Leaves the zoom to the viewer: the PDF gets no open action, which some e-invoice validators require. Send it to get that; a Factur-X e-invoice always gets it.\n","enum":["fullpage","fullwidth","real","default"],"default":"fullwidth","example":"fullwidth"},"layout":{"type":"string","description":"Page layout\n* `SinglePage` - One page at a time\n* `OneColumn` - Pages in one continuous column\n* `TwoColumnLeft` - Pages in two columns, odd-numbered pages on the left\n* `TwoColumnRight` - Pages in two columns, odd-numbered pages on the right\n","enum":["SinglePage","OneColumn","TwoColumnLeft","TwoColumnRight"],"default":"SinglePage","example":"SinglePage"},"mode":{"type":"string","description":"Panel shown when the document opens\n* `UseNone` - No panel\n* `UseOutlines` - Document outline (bookmarks)\n* `UseThumbs` - Page thumbnails\n* `FullScreen` - Full-screen mode, without menu bar or window controls\n","enum":["UseNone","UseOutlines","UseThumbs","FullScreen"],"default":"UseNone","example":"UseNone"}}}},"description":"Request parameters, including template id, data and formats."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/documents/generate/async",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["generate_document_batch", {
    name: "generate_document_batch",
    description: `Allows to merge multiple templates with data and returns base64 encoded document or public URL to a document. NB! When the public URL option is used, the document is stored for 30 days and automatically deleted.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["template"],"properties":{"template":{"description":"Array of templates with data to generate documents from","type":"array","items":{"type":"object","description":"Template id, version id and data","properties":{"id":{"oneOf":[{"type":"number"},{"type":"string"}],"description":"Template ID or Public template ID"},"version_id":{"type":"number","description":"Template version ID"},"data":{"description":"Data used to generate the document. This can be an object, an array of objects, a public URL returning JSON, or a JSON-encoded string.","oneOf":[{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},{"type":"array","description":"JSON data used to replace data fields in the template","items":{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},"example":[{"id":123,"name":"John Smith","birthdate":"2000-05-12","role":"Developer"},{"id":123,"name":"Jane Doe","birthdate":"1999-03-12","role":"Manager"}]},{"type":"string","description":"Public URL that returns the JSON data, or the JSON data encoded as a string (URL-encoding is also accepted).","example":"https://example.com/invoice-data.json"}]}}}},"format":{"description":"Document format.","type":"string","enum":["pdf","html"],"default":"pdf","example":"pdf"},"output":{"description":"Response format. When the \"file\" option is used the API returns the file inline. With the \"url\" and \"viewer\" option, the document is stored for 30 days and automatically deleted.","type":"string","enum":["base64","url","file","viewer"],"default":"base64"},"name":{"type":"string","description":"Generated document name (optional)","default":"","maxLength":255},"testing":{"type":"boolean","description":"When set to true the generation is not counted as merge (monthly usage), but a large PREVIEW stamp is added.","default":false},"print":{"type":"boolean","description":"When set to true, the PDF opens the print dialog when it is opened in a viewer.","default":false,"example":false},"empty_labels":{"type":"integer","minimum":0,"description":"Number of label positions to leave empty at the start of the first sheet. Only applies to label templates.","default":0,"example":0},"attachments":{"type":"array","description":"Files embedded into the generated PDF as attachments. Only PDF and XML files are accepted.","items":{"type":"object","required":["name","content"],"properties":{"name":{"type":"string","maxLength":255,"description":"File name, must end with `.pdf` or `.xml`","example":"invoice.xml"},"content":{"type":"string","format":"byte","description":"Base64 encoded file content","example":"PD94bWwgdmVyc2lvbj0iMS4wIj8+PGludm9pY2UvPg=="}}}},"metadata":{"type":"object","description":"Metadata object (optional)","properties":{"author":{"type":"string","description":"Document author","default":"Organization name","maxLength":255},"language":{"type":"string","description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","default":"en"}}},"display_mode":{"type":["object","null"],"description":"How a PDF viewer opens the document (optional). Applies to PDF output. A value left out takes the default listed for it, as a document generated without `display_mode` does; `null` is the same as leaving `display_mode` out.","additionalProperties":false,"properties":{"zoom":{"type":"string","description":"Initial zoom. Left out, it is `fullwidth`, not the value named `default`.\n* `fullpage` - Fits the whole page in the window\n* `fullwidth` - Fits the page width to the window\n* `real` - Actual size (100%)\n* `default` - Leaves the zoom to the viewer: the PDF gets no open action, which some e-invoice validators require. Send it to get that; a Factur-X e-invoice always gets it.\n","enum":["fullpage","fullwidth","real","default"],"default":"fullwidth","example":"fullwidth"},"layout":{"type":"string","description":"Page layout\n* `SinglePage` - One page at a time\n* `OneColumn` - Pages in one continuous column\n* `TwoColumnLeft` - Pages in two columns, odd-numbered pages on the left\n* `TwoColumnRight` - Pages in two columns, odd-numbered pages on the right\n","enum":["SinglePage","OneColumn","TwoColumnLeft","TwoColumnRight"],"default":"SinglePage","example":"SinglePage"},"mode":{"type":"string","description":"Panel shown when the document opens\n* `UseNone` - No panel\n* `UseOutlines` - Document outline (bookmarks)\n* `UseThumbs` - Page thumbnails\n* `FullScreen` - Full-screen mode, without menu bar or window controls\n","enum":["UseNone","UseOutlines","UseThumbs","FullScreen"],"default":"UseNone","example":"UseNone"}}}},"description":"Request parameters, including template id, data and formats."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/documents/generate/batch",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["generate_document_batch_async", {
    name: "generate_document_batch_async",
    description: `Merges template with data as asynchronous job and makes POST request to callback URL defined in the request. Request uses the same format as response of synchronous generation endpoint.
The job id is also added to the callback request as header PDF-API-Job-Id

*Example response from callback URL:*
\`\`\`
{
  "response": "https://us1.pdfgeneratorapi.com/share/12821/VBERi0xLjcKJeLjz9MKNyAwIG9i",
  "meta": {
    "name": "a2bd25b8921f3dc7a440fd7f427f90a4.pdf",
    "display_name": "a2bd25b8921f3dc7a440fd7f427f90a4",
    "encoding": "binary",
    "content-type": "application/pdf"
  }
}
\`\`\`
`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["template","callback"],"properties":{"template":{"description":"Array of templates with data to generate documents from","type":"array","items":{"type":"object","description":"Template id, version id and data","properties":{"id":{"oneOf":[{"type":"number"},{"type":"string"}],"description":"Template ID or Public template ID"},"version_id":{"type":"number","description":"Template version ID"},"data":{"description":"Data used to generate the document. This can be an object, an array of objects, a public URL returning JSON, or a JSON-encoded string.","oneOf":[{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},{"type":"array","description":"JSON data used to replace data fields in the template","items":{"type":"object","description":"JSON data used to replace data fields in the template","example":{"id":123,"name":"John Smith","birthdate":"2000-01-01","role":"Developer"}},"example":[{"id":123,"name":"John Smith","birthdate":"2000-05-12","role":"Developer"},{"id":123,"name":"Jane Doe","birthdate":"1999-03-12","role":"Manager"}]},{"type":"string","description":"Public URL that returns the JSON data, or the JSON data encoded as a string (URL-encoding is also accepted).","example":"https://example.com/invoice-data.json"}]}}}},"callback":{"type":"object","required":["url"],"description":"Callback URL and optional headers","properties":{"url":{"type":"string","description":"Public HTTPS callback URL that is used to make a POST request when the document is generated.","pattern":"^https://","example":"https://example.org/document-callback"},"headers":{"type":"object","description":"A key-value pairs of header values sent with the POST request.","example":{"Content-type":"application/json","Custom-header":"ABCDE12345678"}}}},"format":{"description":"Document format.","type":"string","enum":["pdf","html"],"default":"pdf","example":"pdf"},"output":{"description":"The generated document is returned as base64 string or URL which is stored for 30 days and automatically deleted.","type":"string","enum":["base64","url","viewer"],"default":"base64"},"name":{"type":"string","description":"Generated document name (optional)","default":"","maxLength":255},"testing":{"type":"boolean","description":"When set to true the generation is not counted as merge (monthly usage), but a large PREVIEW stamp is added.","default":false},"print":{"type":"boolean","description":"When set to true, the PDF opens the print dialog when it is opened in a viewer.","default":false,"example":false},"empty_labels":{"type":"integer","minimum":0,"description":"Number of label positions to leave empty at the start of the first sheet. Only applies to label templates.","default":0,"example":0},"attachments":{"type":"array","description":"Files embedded into the generated PDF as attachments. Only PDF and XML files are accepted.","items":{"type":"object","required":["name","content"],"properties":{"name":{"type":"string","maxLength":255,"description":"File name, must end with `.pdf` or `.xml`","example":"invoice.xml"},"content":{"type":"string","format":"byte","description":"Base64 encoded file content","example":"PD94bWwgdmVyc2lvbj0iMS4wIj8+PGludm9pY2UvPg=="}}}},"metadata":{"type":"object","description":"Metadata object (optional)","properties":{"author":{"type":"string","description":"Document author","default":"Organization name","maxLength":255},"language":{"type":"string","description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","default":"en"}}},"display_mode":{"type":["object","null"],"description":"How a PDF viewer opens the document (optional). Applies to PDF output. A value left out takes the default listed for it, as a document generated without `display_mode` does; `null` is the same as leaving `display_mode` out.","additionalProperties":false,"properties":{"zoom":{"type":"string","description":"Initial zoom. Left out, it is `fullwidth`, not the value named `default`.\n* `fullpage` - Fits the whole page in the window\n* `fullwidth` - Fits the page width to the window\n* `real` - Actual size (100%)\n* `default` - Leaves the zoom to the viewer: the PDF gets no open action, which some e-invoice validators require. Send it to get that; a Factur-X e-invoice always gets it.\n","enum":["fullpage","fullwidth","real","default"],"default":"fullwidth","example":"fullwidth"},"layout":{"type":"string","description":"Page layout\n* `SinglePage` - One page at a time\n* `OneColumn` - Pages in one continuous column\n* `TwoColumnLeft` - Pages in two columns, odd-numbered pages on the left\n* `TwoColumnRight` - Pages in two columns, odd-numbered pages on the right\n","enum":["SinglePage","OneColumn","TwoColumnLeft","TwoColumnRight"],"default":"SinglePage","example":"SinglePage"},"mode":{"type":"string","description":"Panel shown when the document opens\n* `UseNone` - No panel\n* `UseOutlines` - Document outline (bookmarks)\n* `UseThumbs` - Page thumbnails\n* `FullScreen` - Full-screen mode, without menu bar or window controls\n","enum":["UseNone","UseOutlines","UseThumbs","FullScreen"],"default":"UseNone","example":"UseNone"}}}},"description":"Request parameters, including template id, data and formats."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/documents/generate/batch/async",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_async_job_status", {
    name: "get_async_job_status",
    description: `Returns status of an async job`,
    inputSchema: {"type":"object","properties":{"jobId":{"type":"string","description":"Job id","format":"uuid","example":"968b8a3a-e8ac-49cc-a670-25db545813ed"}},"required":["jobId"]},
    method: "get",
    pathTemplate: "/documents/async/{jobId}",
    executionParameters: [{"name":"jobId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["get_workspaces", {
    name: "get_workspaces",
    description: `Returns all workspaces in the organization`,
    inputSchema: {"type":"object","properties":{"page":{"type":"number","default":1,"description":"Pagination: page to return"},"per_page":{"type":"number","default":15,"description":"Pagination: How many records to return per page"},"order_by":{"type":"string","enum":["id","name","identifier","created_at"],"default":"id","description":"Field to sort the workspaces by"},"order_direction":{"type":"string","enum":["asc","desc"],"default":"desc","description":"Sort direction"},"activated":{"type":"integer","enum":[0,1],"description":"Returns only active (`1`) or deactivated (`0`) workspaces"},"search":{"type":"string","description":"Returns workspaces whose ID, name or identifier contains the search value"}}},
    method: "get",
    pathTemplate: "/workspaces",
    executionParameters: [{"name":"page","in":"query"},{"name":"per_page","in":"query"},{"name":"order_by","in":"query"},{"name":"order_direction","in":"query"},{"name":"activated","in":"query"},{"name":"search","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["create_workspace", {
    name: "create_workspace",
    description: `Creates a regular workspace with identifier specified in the request.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["identifier"],"properties":{"identifier":{"description":"A unique identifier of the workspace. Make sure that you can generate the same identifier for your user.","type":"string","maxLength":120,"example":"demo.example@actualreports.com"}},"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/workspaces",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_workspace", {
    name: "get_workspace",
    description: `Returns workspace information for the workspace identifier specified in the request.`,
    inputSchema: {"type":"object","properties":{"workspaceIdentifier":{"type":"string","description":"Workspace identifier"}},"required":["workspaceIdentifier"]},
    method: "get",
    pathTemplate: "/workspaces/{workspaceIdentifier}",
    executionParameters: [{"name":"workspaceIdentifier","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["delete_workspace", {
    name: "delete_workspace",
    description: `Delete workspace. Only regular workspaces can be deleted.`,
    inputSchema: {"type":"object","properties":{"workspaceIdentifier":{"type":"string","description":"Workspace identifier"}},"required":["workspaceIdentifier"]},
    method: "delete",
    pathTemplate: "/workspaces/{workspaceIdentifier}",
    executionParameters: [{"name":"workspaceIdentifier","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["convert_html_to_pdf", {
    name: "convert_html_to_pdf",
    description: `Converts HTML content to PDF`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["content"],"properties":{"content":{"type":"string","description":"HTML content"},"paper_size":{"type":"string","description":"PDF page size","enum":["a0","a1","a2","a3","a4","legal","tabloid","letter"],"default":"a4"},"orientation":{"type":"string","description":"Page orientation","enum":["portrait","landscape"],"default":"portrait"},"output":{"type":"string","description":"Output","enum":["base64","file"],"default":"base64"},"filename":{"type":"string","description":"Document name. Left out, the document gets a generated name.","maxLength":255}},"description":"The JSON request body."}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/conversion/html2pdf",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["convert_url_to_pdf", {
    name: "convert_url_to_pdf",
    description: `Converts public URL to PDF.

By default the page is printed once its network activity settles. Pages that keep making background requests (e.g. single-page applications) can signal when they have finished rendering with \`wait_for_css\` and/or \`wait_for_js\`; the page is then printed as soon as the signal is met. When both are given, both must be met.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"The JSON request body.","type":"object","required":["url"],"properties":{"url":{"type":"string","description":"Public HTTPS URL of an HTML page","pattern":"^https://","example":"https://example.org"},"paper_size":{"type":"string","description":"PDF page size","enum":["a0","a1","a2","a3","a4","legal","tabloid","letter"],"default":"a4"},"orientation":{"description":"Page orientation","type":"string","enum":["portrait","landscape"],"default":"portrait"},"output":{"type":"string","description":"Output","enum":["base64","file"],"default":"base64"},"filename":{"type":"string","description":"Document name. Left out, the document gets a generated name.","maxLength":255},"wait_for_css":{"type":"string","maxLength":100,"description":"CSS selector of an element to wait for before the page is printed; see `wait_for_css_state`"},"wait_for_css_state":{"type":"string","enum":["present","visible"],"default":"present","description":"How `wait_for_css` matches. `present` waits until the element exists, even if it is empty or hidden (e.g. a `<div id=\"report-ready\"></div>` marker); `visible` waits until it is also visible with a non-empty size (e.g. a chart that appears when data has loaded)."},"wait_for_js":{"type":"string","maxLength":200,"description":"JavaScript expression evaluated in the page every 100ms; the page is printed once it is truthy. Promises are awaited, and an expression that throws counts as not ready yet."},"wait_timeout":{"type":"integer","minimum":1,"maximum":60,"default":30,"description":"Seconds to wait for `wait_for_css` / `wait_for_js` before applying `on_wait_timeout`"},"on_wait_timeout":{"type":"string","enum":["error","print"],"default":"error","description":"What to do when the wait signal is not met within `wait_timeout`. `error` returns a 422 response; `print` prints the page as it is."}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/conversion/url2pdf",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_forms", {
    name: "get_forms",
    description: `Returns a list of forms available for the organization`,
    inputSchema: {"type":"object","properties":{"page":{"type":"number","default":1,"description":"Pagination: page to return"},"per_page":{"type":"number","default":15,"description":"Pagination: How many records to return per page"},"order_by":{"type":"string","enum":["id","name","created_at","updated_at"],"default":"id","description":"Field to sort the forms by"},"order_direction":{"type":"string","enum":["asc","desc"],"default":"desc","description":"Sort direction"},"search":{"type":"string","description":"Returns forms whose name or ID contains the search value"}}},
    method: "get",
    pathTemplate: "/forms",
    executionParameters: [{"name":"page","in":"query"},{"name":"per_page","in":"query"},{"name":"order_by","in":"query"},{"name":"order_direction","in":"query"},{"name":"search","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_form_schema", {
    name: "get_form_schema",
    description: `Returns Form JSON Schema which defines the structure of the Form Definition.`,
    inputSchema: {"type":"object","properties":{}},
    method: "get",
    pathTemplate: "/forms/schema",
    executionParameters: [],
    requestBodyContentType: undefined,
  }],
  ["create_form", {
    name: "create_form",
    description: `Creates a new form based on the configuration sent in the request body.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"Form configuration","type":"object","required":["name","actions","fields"],"properties":{"template_id":{"type":["integer","null"],"description":"Template ID which is connected to the form"},"name":{"type":"string","description":"Form name","minLength":1,"maxLength":255},"actions":{"type":"array","description":"Array of action configurations. Each action is a separate object with a single key; leave an action out to disable it.","minItems":1,"items":{"anyOf":[{"type":"object","description":"Saves the generated document to Document Storage.","properties":{"store_document":{"type":"boolean"}}},{"type":"object","description":"Lets the person who fills in the form download the generated document.","properties":{"download_document":{"type":"boolean"}}},{"type":"object","description":"Posts the submitted answers as JSON to the specified HTTPS URL. When the form also stores the document (store_document) and has a template, the request includes the generated document as well; otherwise only the answers are sent.","properties":{"send_document":{"type":"object","required":["url"],"properties":{"url":{"type":"string","format":"uri","description":"URL that receives the submitted answers as JSON, and the generated document when the form also stores it. Must use HTTPS."},"headers":{"type":"array","description":"Optional HTTP headers to include with the delivery request.","items":{"type":"object","required":["name","value"],"properties":{"name":{"type":"string","description":"Header name","minLength":1,"maxLength":255},"value":{"type":"string","description":"Header value","minLength":1,"maxLength":255}}}}}}}},{"type":"object","description":"Lets the person who fills in the form view and sign the generated document.","properties":{"sign_document":{"type":"boolean"}}}]}},"fields":{"type":"array","description":"Input fields shown on the form, in display order. Field names must be unique within the form.","minItems":1,"items":{"type":"object","description":"Form field definition","required":["label","name","type","required"],"properties":{"label":{"type":"string","description":"Field label displayed in the form","minLength":1,"maxLength":128},"name":{"type":"string","description":"Data field name. For example \"name\" can be used as \"{name}\" in the document as placeholder.","minLength":1,"maxLength":128},"type":{"type":"string","description":"Field type\n* `text` - Free text input\n* `integer` - Whole number input\n* `number` - Decimal number input\n* `date` - Date picker\n* `signature` - Hand-drawn signature, stored as an image\n* `select` - Dropdown with a single choice. Requires `subRows` with options and a `default` value\n* `multi-select` - Dropdown with multiple choices. Requires `subRows` with options\n* `table` - Repeating rows of values. Its columns are defined in `subRows`\n* `image` - Image upload\n* `pdf` - PDF file upload\n","enum":["text","integer","number","date","signature","select","multi-select","table","image","pdf"]},"required":{"type":"boolean","description":"Specifies if the field is required or not"},"default":{"type":["string","null"],"description":"Value pre-filled in the field. Required for `select` fields and must be one of the options. Not used by `table` fields.","minLength":1,"maxLength":255},"description":{"type":["string","null"],"description":"Help text shown with the field","minLength":1,"maxLength":1024},"subRows":{"type":"array","description":"Options for `select` and `multi-select` fields (a single object), columns for `table` fields. Not used by other field types.","items":{"anyOf":[{"type":"object","description":"Choices of a `select` or `multi-select` field","required":["options"],"properties":{"options":{"type":"string","description":"Comma-separated list of choices. Whitespace around each choice is trimmed and choices must be unique.","minLength":1,"maxLength":1275}}},{"type":"object","description":"Table column definition. Column names must be unique within the table.","required":["label","name","type","required"],"properties":{"label":{"type":"string","description":"Column label displayed in the form","minLength":1,"maxLength":128},"name":{"type":"string","description":"Data field name of the column","minLength":1,"maxLength":128},"type":{"type":"string","description":"Column type. `select` columns require `subRows` with options and a `default` value.","enum":["text","integer","number","date","select","image","pdf"]},"required":{"type":"boolean","description":"Specifies if the column is required or not"},"default":{"type":["string","null"],"description":"Value pre-filled in the column. Required for `select` columns and must be one of the options.","minLength":1,"maxLength":255},"subRows":{"type":"array","description":"Options for `select` columns (a single object). Not used by other column types.","maxItems":1,"items":{"type":"object","description":"Choices of a `select` or `multi-select` field","required":["options"],"properties":{"options":{"type":"string","description":"Comma-separated list of choices. Whitespace around each choice is trimmed and choices must be unique.","minLength":1,"maxLength":1275}}}}}}]}}}}},"configuration":{"type":"object","description":"Optional display configuration shown around the form fields in the embeddable Form Builder and in the shared data collection form.","properties":{"title":{"type":["string","null"],"description":"Form title displayed above the form","minLength":1,"maxLength":255},"intro":{"type":["string","null"],"description":"Introductory text displayed above the form fields. Supports rich text.","minLength":1,"maxLength":1275},"outro":{"type":["string","null"],"description":"Closing text displayed below the form fields. Supports rich text.","minLength":1,"maxLength":1275}}}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/forms",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["import_form", {
    name: "import_form",
    description: `Creates a new form based on editable PDF. Form fields are created from the editable fields of the PDF. The optional \`form\` object sets the form name, template, actions and configuration.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"Import editable PDF via URL or base64 string as form","oneOf":[{"type":"object","required":["file_url"],"properties":{"file_url":{"description":"PDF file from remote URL to import","type":"string"},"form":{"type":"object","description":"Optional form settings applied to the imported form. Form fields are created from the editable fields of the PDF. When `form` is sent, `name` and `actions` are required.","required":["name","actions"],"properties":{"template_id":{"type":["integer","null"],"description":"Template ID which is connected to the form"},"name":{"type":"string","description":"Form name","minLength":1,"maxLength":255},"actions":{"type":"array","description":"Array of action configurations. Each action is a separate object with a single key; leave an action out to disable it.","minItems":1,"items":{"anyOf":[{"type":"object","description":"Saves the generated document to Document Storage.","properties":{"store_document":{"type":"boolean"}}},{"type":"object","description":"Lets the person who fills in the form download the generated document.","properties":{"download_document":{"type":"boolean"}}},{"type":"object","description":"Posts the submitted answers as JSON to the specified HTTPS URL. When the form also stores the document (store_document) and has a template, the request includes the generated document as well; otherwise only the answers are sent.","properties":{"send_document":{"type":"object","required":["url"],"properties":{"url":{"type":"string","format":"uri","description":"URL that receives the submitted answers as JSON, and the generated document when the form also stores it. Must use HTTPS."},"headers":{"type":"array","description":"Optional HTTP headers to include with the delivery request.","items":{"type":"object","required":["name","value"],"properties":{"name":{"type":"string","description":"Header name","minLength":1,"maxLength":255},"value":{"type":"string","description":"Header value","minLength":1,"maxLength":255}}}}}}}},{"type":"object","description":"Lets the person who fills in the form view and sign the generated document.","properties":{"sign_document":{"type":"boolean"}}}]}},"configuration":{"type":"object","description":"Optional display configuration shown around the form fields in the embeddable Form Builder and in the shared data collection form.","properties":{"title":{"type":["string","null"],"description":"Form title displayed above the form","minLength":1,"maxLength":255},"intro":{"type":["string","null"],"description":"Introductory text displayed above the form fields. Supports rich text.","minLength":1,"maxLength":1275},"outro":{"type":["string","null"],"description":"Closing text displayed below the form fields. Supports rich text.","minLength":1,"maxLength":1275}}}}}}},{"type":"object","required":["file_base64"],"properties":{"file_base64":{"description":"PDF file from base64 string to import","type":"string"},"form":{"type":"object","description":"Optional form settings applied to the imported form. Form fields are created from the editable fields of the PDF. When `form` is sent, `name` and `actions` are required.","required":["name","actions"],"properties":{"template_id":{"type":["integer","null"],"description":"Template ID which is connected to the form"},"name":{"type":"string","description":"Form name","minLength":1,"maxLength":255},"actions":{"type":"array","description":"Array of action configurations. Each action is a separate object with a single key; leave an action out to disable it.","minItems":1,"items":{"anyOf":[{"type":"object","description":"Saves the generated document to Document Storage.","properties":{"store_document":{"type":"boolean"}}},{"type":"object","description":"Lets the person who fills in the form download the generated document.","properties":{"download_document":{"type":"boolean"}}},{"type":"object","description":"Posts the submitted answers as JSON to the specified HTTPS URL. When the form also stores the document (store_document) and has a template, the request includes the generated document as well; otherwise only the answers are sent.","properties":{"send_document":{"type":"object","required":["url"],"properties":{"url":{"type":"string","format":"uri","description":"URL that receives the submitted answers as JSON, and the generated document when the form also stores it. Must use HTTPS."},"headers":{"type":"array","description":"Optional HTTP headers to include with the delivery request.","items":{"type":"object","required":["name","value"],"properties":{"name":{"type":"string","description":"Header name","minLength":1,"maxLength":255},"value":{"type":"string","description":"Header value","minLength":1,"maxLength":255}}}}}}}},{"type":"object","description":"Lets the person who fills in the form view and sign the generated document.","properties":{"sign_document":{"type":"boolean"}}}]}},"configuration":{"type":"object","description":"Optional display configuration shown around the form fields in the embeddable Form Builder and in the shared data collection form.","properties":{"title":{"type":["string","null"],"description":"Form title displayed above the form","minLength":1,"maxLength":255},"intro":{"type":["string","null"],"description":"Introductory text displayed above the form fields. Supports rich text.","minLength":1,"maxLength":1275},"outro":{"type":["string","null"],"description":"Closing text displayed below the form fields. Supports rich text.","minLength":1,"maxLength":1275}}}}}}}]}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/forms/import",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_form", {
    name: "get_form",
    description: `Returns form configuration`,
    inputSchema: {"type":"object","properties":{"formId":{"type":"number","description":"Form unique identifier"}},"required":["formId"]},
    method: "get",
    pathTemplate: "/forms/{formId}",
    executionParameters: [{"name":"formId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["update_form", {
    name: "update_form",
    description: `Updates the form configuration. The form configuration must be complete as the entire configuration is replaced and not merged.`,
    inputSchema: {"type":"object","properties":{"formId":{"type":"number","description":"Form unique identifier"},"requestBody":{"description":"Form configuration","type":"object","required":["name","actions","fields"],"properties":{"template_id":{"type":["integer","null"],"description":"Template ID which is connected to the form"},"name":{"type":"string","description":"Form name","minLength":1,"maxLength":255},"actions":{"type":"array","description":"Array of action configurations. Each action is a separate object with a single key; leave an action out to disable it.","minItems":1,"items":{"anyOf":[{"type":"object","description":"Saves the generated document to Document Storage.","properties":{"store_document":{"type":"boolean"}}},{"type":"object","description":"Lets the person who fills in the form download the generated document.","properties":{"download_document":{"type":"boolean"}}},{"type":"object","description":"Posts the submitted answers as JSON to the specified HTTPS URL. When the form also stores the document (store_document) and has a template, the request includes the generated document as well; otherwise only the answers are sent.","properties":{"send_document":{"type":"object","required":["url"],"properties":{"url":{"type":"string","format":"uri","description":"URL that receives the submitted answers as JSON, and the generated document when the form also stores it. Must use HTTPS."},"headers":{"type":"array","description":"Optional HTTP headers to include with the delivery request.","items":{"type":"object","required":["name","value"],"properties":{"name":{"type":"string","description":"Header name","minLength":1,"maxLength":255},"value":{"type":"string","description":"Header value","minLength":1,"maxLength":255}}}}}}}},{"type":"object","description":"Lets the person who fills in the form view and sign the generated document.","properties":{"sign_document":{"type":"boolean"}}}]}},"fields":{"type":"array","description":"Input fields shown on the form, in display order. Field names must be unique within the form.","minItems":1,"items":{"type":"object","description":"Form field definition","required":["label","name","type","required"],"properties":{"label":{"type":"string","description":"Field label displayed in the form","minLength":1,"maxLength":128},"name":{"type":"string","description":"Data field name. For example \"name\" can be used as \"{name}\" in the document as placeholder.","minLength":1,"maxLength":128},"type":{"type":"string","description":"Field type\n* `text` - Free text input\n* `integer` - Whole number input\n* `number` - Decimal number input\n* `date` - Date picker\n* `signature` - Hand-drawn signature, stored as an image\n* `select` - Dropdown with a single choice. Requires `subRows` with options and a `default` value\n* `multi-select` - Dropdown with multiple choices. Requires `subRows` with options\n* `table` - Repeating rows of values. Its columns are defined in `subRows`\n* `image` - Image upload\n* `pdf` - PDF file upload\n","enum":["text","integer","number","date","signature","select","multi-select","table","image","pdf"]},"required":{"type":"boolean","description":"Specifies if the field is required or not"},"default":{"type":["string","null"],"description":"Value pre-filled in the field. Required for `select` fields and must be one of the options. Not used by `table` fields.","minLength":1,"maxLength":255},"description":{"type":["string","null"],"description":"Help text shown with the field","minLength":1,"maxLength":1024},"subRows":{"type":"array","description":"Options for `select` and `multi-select` fields (a single object), columns for `table` fields. Not used by other field types.","items":{"anyOf":[{"type":"object","description":"Choices of a `select` or `multi-select` field","required":["options"],"properties":{"options":{"type":"string","description":"Comma-separated list of choices. Whitespace around each choice is trimmed and choices must be unique.","minLength":1,"maxLength":1275}}},{"type":"object","description":"Table column definition. Column names must be unique within the table.","required":["label","name","type","required"],"properties":{"label":{"type":"string","description":"Column label displayed in the form","minLength":1,"maxLength":128},"name":{"type":"string","description":"Data field name of the column","minLength":1,"maxLength":128},"type":{"type":"string","description":"Column type. `select` columns require `subRows` with options and a `default` value.","enum":["text","integer","number","date","select","image","pdf"]},"required":{"type":"boolean","description":"Specifies if the column is required or not"},"default":{"type":["string","null"],"description":"Value pre-filled in the column. Required for `select` columns and must be one of the options.","minLength":1,"maxLength":255},"subRows":{"type":"array","description":"Options for `select` columns (a single object). Not used by other column types.","maxItems":1,"items":{"type":"object","description":"Choices of a `select` or `multi-select` field","required":["options"],"properties":{"options":{"type":"string","description":"Comma-separated list of choices. Whitespace around each choice is trimmed and choices must be unique.","minLength":1,"maxLength":1275}}}}}}]}}}}},"configuration":{"type":"object","description":"Optional display configuration shown around the form fields in the embeddable Form Builder and in the shared data collection form.","properties":{"title":{"type":["string","null"],"description":"Form title displayed above the form","minLength":1,"maxLength":255},"intro":{"type":["string","null"],"description":"Introductory text displayed above the form fields. Supports rich text.","minLength":1,"maxLength":1275},"outro":{"type":["string","null"],"description":"Closing text displayed below the form fields. Supports rich text.","minLength":1,"maxLength":1275}}}}}},"required":["formId","requestBody"]},
    method: "put",
    pathTemplate: "/forms/{formId}",
    executionParameters: [{"name":"formId","in":"path"}],
    requestBodyContentType: "application/json",
  }],
  ["delete_form", {
    name: "delete_form",
    description: `Deletes the form with specified id`,
    inputSchema: {"type":"object","properties":{"formId":{"type":"number","description":"Form unique identifier"}},"required":["formId"]},
    method: "delete",
    pathTemplate: "/forms/{formId}",
    executionParameters: [{"name":"formId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["share_form", {
    name: "share_form",
    description: `Creates an unique sharing URL to collect form data`,
    inputSchema: {"type":"object","properties":{"formId":{"type":"number","description":"Form unique identifier"}},"required":["formId"]},
    method: "post",
    pathTemplate: "/forms/{formId}/share",
    executionParameters: [{"name":"formId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["generate_qr_code", {
    name: "generate_qr_code",
    description: `Creates a QR code based on the configuration`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["content"],"properties":{"content":{"type":"string","minLength":1,"maxLength":4296,"description":"The content which is used to generate QR code","example":"My QR Code"},"color":{"description":"QR code color as a hex color code","type":"string","pattern":"^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$","default":"#000000","example":"#000000"},"logo_base64":{"description":"A logo as a base64 image string (PNG, JPEG, WebP or AVIF) to add on the QR code. Cannot be combined with `logo_url`.","type":"string"},"logo_url":{"description":"Public HTTPS URL of a logo image (PNG, JPEG, WebP or AVIF) to add on the QR code. Cannot be combined with `logo_base64`.","type":"string","pattern":"^https://"},"output":{"description":"Response format","type":"string","enum":["file","base64"],"default":"base64"}},"description":"QR Code configuration"}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/assets/qrcode",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["create_einvoice", {
    name: "create_einvoice",
    description: `This endpoint transforms a JSON payload into an XML-based e-invoice that is fully compliant with the European EN 16931 standard. The generated output can be formatted in either UBL (Universal Business Language) or CII (Cross-Industry Invoice) syntax, ensuring interoperability across B2B and B2G platforms. The JSON payload follows Peppol BIS Billing 3.0 UBL Invoice described here: https://docs.peppol.eu/poacc/billing/3.0/

**Credit notes:** A credit note uses the same \`ubl:Invoice\` payload as an invoice:

* Set \`cbc:InvoiceTypeCode\` (BT-3) to a code from the \`UNCL1001-cn\` list of \`get_einvoice_schema\`, such as \`381\`. Codes from \`UNCL1001-inv\`, such as \`380\`, \`384\` or \`389\`, describe invoices.
* Reference the original invoice in \`cac:BillingReference\`. It is an array: \`[{"cac:InvoiceDocumentReference": {"cbc:ID": "RE-2026-042", "cbc:IssueDate": "2026-11-01"}}]\`. \`cbc:ID\` is BT-25; \`cbc:IssueDate\` (BT-26) is optional.
* Amounts and quantities stay positive, as on the original invoice: the type code is what makes the document a credit.

UBL output for a \`UNCL1001-cn\` code is a UBL \`CreditNote\` document (\`cac:CreditNoteLine\`, \`cbc:CreditedQuantity\`); any other code gives a UBL \`Invoice\`. CII output, including Factur-X, carries the code in \`ram:TypeCode\` and the reference in \`ram:InvoiceReferencedDocument\`.

With \`UBL\` or \`XRECHNUNG-UBL\`, a credit note code produces a UBL \`CreditNote\`. \`Factur-X-Minimum\` leaves the invoice reference out.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["data"],"properties":{"data":{"description":"JSON payload that represents the Peppol BIS Billing 3.0 UBL Invoice (https://docs.peppol.eu/poacc/billing/3.0/) Use `get_einvoice_schema` to see the detailed payload structure. The object has a single key, `ubl:Invoice`; any other key is rejected with 422.","type":"object"},"type":{"description":"Syntax or profile of the generated e-invoice XML.","type":"string","enum":["UBL","CII","XRECHNUNG-UBL","XRECHNUNG-CII","Factur-X-XRechnung","Factur-X-Extended","Factur-X-EN16931","Factur-X-Basic","Factur-X-BasicWL","Factur-X-Minimum"],"default":"UBL","example":"UBL"},"output":{"description":"Response format. When the \"file\" option is used the API returns the file inline.","type":"string","enum":["base64","file"],"default":"base64"}},"description":"eInvoice conversion"}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/einvoice",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["create_xrechnung_einvoice", {
    name: "create_xrechnung_einvoice",
    description: `This endpoint transforms a JSON payload into an XML-based XRechnung e-invoice that is fully compliant with the European EN 16931 standard. The generated output follows the XRechnung format and can be formatted in either UBL (Universal Business Language) or CII (Cross-Industry Invoice) syntax, ensuring interoperability across B2B and B2G platforms. The JSON payload follows Peppol BIS Billing 3.0 UBL Invoice described here: https://docs.peppol.eu/poacc/billing/3.0/

**Credit notes:** A credit note uses the same \`ubl:Invoice\` payload as an invoice:

* Set \`cbc:InvoiceTypeCode\` (BT-3) to a code from the \`UNCL1001-cn\` list of \`get_einvoice_schema\`, such as \`381\`. Codes from \`UNCL1001-inv\`, such as \`380\`, \`384\` or \`389\`, describe invoices.
* Reference the original invoice in \`cac:BillingReference\`. It is an array: \`[{"cac:InvoiceDocumentReference": {"cbc:ID": "RE-2026-042", "cbc:IssueDate": "2026-11-01"}}]\`. \`cbc:ID\` is BT-25; \`cbc:IssueDate\` (BT-26) is optional.
* Amounts and quantities stay positive, as on the original invoice: the type code is what makes the document a credit.

UBL output for a \`UNCL1001-cn\` code is a UBL \`CreditNote\` document (\`cac:CreditNoteLine\`, \`cbc:CreditedQuantity\`); any other code gives a UBL \`Invoice\`. CII output carries the code in \`ram:TypeCode\` and the reference in \`ram:InvoiceReferencedDocument\`.

Only \`type: CII\` produces XRechnung CII; any other type produces XRechnung UBL, which is a \`CreditNote\` for a credit note code. XRechnung rule BR-DE-17 recommends BT-3 codes 326, 380, 381, 384, 389, 875, 876 and 877; other codes pass validation with a warning.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["data"],"properties":{"data":{"description":"JSON payload that represents the Peppol BIS Billing 3.0 UBL Invoice (https://docs.peppol.eu/poacc/billing/3.0/) Use `get_einvoice_schema` to see the detailed payload structure. The object has a single key, `ubl:Invoice`; any other key is rejected with 422.","type":"object"},"type":{"description":"Syntax of the XRechnung invoice. `UBL`, the default, produces XRechnung UBL; `CII` produces XRechnung CII.","type":"string","enum":["UBL","CII"],"default":"UBL"},"output":{"description":"Response format. When the \"file\" option is used the API returns the file inline.","type":"string","enum":["base64","file"],"default":"base64"}},"description":"eInvoice conversion"}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/einvoice/xrechnung",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["create_facturx_einvoice", {
    name: "create_facturx_einvoice",
    description: `This endpoint transforms a JSON payload into a Factur-X e-invoice that is fully compliant with the European EN 16931 standard. The generated output is always a PDF document, embedding a structured CII (Cross-Industry Invoice) XML according to the Factur-X format into a human-readable invoice, ensuring interoperability across B2B and B2G platforms. The JSON payload follows Peppol BIS Billing 3.0 UBL Invoice described here: https://docs.peppol.eu/poacc/billing/3.0/ Preview mode (\`testing: true\`) is not available for Factur-X.

**Credit notes:** A credit note uses the same \`ubl:Invoice\` payload as an invoice:

* Set \`cbc:InvoiceTypeCode\` (BT-3) to a code from the \`UNCL1001-cn\` list of \`get_einvoice_schema\`, such as \`381\`. Codes from \`UNCL1001-inv\`, such as \`380\`, \`384\` or \`389\`, describe invoices.
* Reference the original invoice in \`cac:BillingReference\`. It is an array: \`[{"cac:InvoiceDocumentReference": {"cbc:ID": "RE-2026-042", "cbc:IssueDate": "2026-11-01"}}]\`. \`cbc:ID\` is BT-25; \`cbc:IssueDate\` (BT-26) is optional.
* Amounts and quantities stay positive, as on the original invoice: the type code is what makes the document a credit.

Factur-X carries the code in \`ram:TypeCode\` and the reference in \`ram:InvoiceReferencedDocument\`.

The \`minimum\` profile leaves the invoice reference out.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","required":["template"],"properties":{"template":{"type":"object","description":"Template id, version id and data","required":["id","data"],"properties":{"id":{"oneOf":[{"type":"number"},{"type":"string"}],"description":"Template ID or Public template ID"},"version_id":{"type":"number","description":"Template version ID"},"data":{"description":"JSON payload that represents the Peppol BIS Billing 3.0 UBL Invoice (https://docs.peppol.eu/poacc/billing/3.0/) Use `get_einvoice_schema` to see the detailed payload structure. The object has a single key, `ubl:Invoice`; any other key is rejected with 422. The PDF is rendered from the same data, so the template can only use fields inside `ubl:Invoice`.","type":"object"}}},"profile":{"description":"Factur-X conformance level.","type":"string","enum":["basic","basicwl","en16931","minimum","extended","xrechnung"],"default":"basic"},"output":{"description":"Response format. When the \"file\" option is used the API returns the file inline. With the \"url\" and \"viewer\" option, the document is stored for 30 days and automatically deleted.","type":"string","enum":["base64","url","file","viewer"],"default":"base64"},"name":{"type":"string","description":"Generated document name (optional)","default":"","maxLength":255},"metadata":{"type":"object","description":"Metadata object (optional)","properties":{"author":{"type":"string","description":"Document author","default":"Organization name","maxLength":255},"language":{"type":"string","description":"Document language as a BCP 47 language tag, e.g. `en` or `de-AT`","default":"en"}}}},"description":"eInvoice conversion"}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/einvoice/facturx",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["get_einvoice_schema", {
    name: "get_einvoice_schema",
    description: `Returns e-invoice JSON schema which defines the structure of the e-invoice.`,
    inputSchema: {"type":"object","properties":{}},
    method: "get",
    pathTemplate: "/einvoice/schema",
    executionParameters: [],
    requestBodyContentType: undefined,
  }],
  ["convert_pdf_to_image", {
    name: "convert_pdf_to_image",
    description: `Converts PDF document to images. Provide either a base64 encoded PDF or a public URL to a PDF file.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"type":"object","properties":{"file_base64":{"type":"string","description":"Base64 encoded PDF file. Required if file_url is not provided.","example":"JVBERi0xLjcKJeLjz9MKNyAwIG9iago8..."},"file_url":{"type":"string","description":"Public HTTPS URL to a PDF file. Required if file_base64 is not provided.","example":"https://example.org/document.pdf"},"format":{"type":"string","description":"Output image format","enum":["png","jpeg","jpg"],"default":"png","example":"png"},"quality":{"type":"integer","description":"Image quality (1-100)","minimum":1,"maximum":100,"default":85,"example":85},"resolution":{"type":"integer","description":"Image resolution in DPI (72-600)","minimum":72,"maximum":600,"default":150,"example":150},"pages":{"type":"string","description":"Page number or range to convert. Use a single number (e.g. \"1\") or a range (e.g. \"1-4\"). Defaults to all pages.","default":"all","example":"1-4"},"output":{"type":"string","description":"Output format","enum":["base64","file"],"default":"base64","example":"base64"},"name":{"type":"string","description":"Document name (max 120 characters). Auto-generated if not provided.","maxLength":120,"example":"my-document"}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/conversion/pdf2image",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["store_document", {
    name: "store_document",
    description: `Uploads a PDF as a URL or a base64 encoded string.`,
    inputSchema: {"type":"object","properties":{"requestBody":{"description":"Document source and optional metadata. Exactly one of `file_base64` or `file_url` is required.","type":"object","properties":{"file_base64":{"type":"string","description":"Base64 encoded PDF file. Required if file_url is not provided.","example":"JVBERi0xLjcKJeLjz9MKNyAwIG9iago8..."},"file_url":{"type":"string","description":"Public HTTPS URL to a PDF file. Required if file_base64 is not provided.","example":"https://example.org/document.pdf"},"prefill":{"type":"object","description":"Viewer prefill data, encrypted into the viewer URL. Only applied when `output` is `viewer`.","properties":{"id_code":{"type":"string","maxLength":128},"first_name":{"type":"string","maxLength":128},"last_name":{"type":"string","maxLength":128},"email":{"type":"string","format":"email","maxLength":120},"signature_id":{"type":"string","maxLength":128},"editable":{"type":"boolean","default":true},"signature_type":{"type":["string","null"],"enum":["draw","simple-electronic-signature","draw-simple-electronic-signature",null],"description":"How the document is signed: `draw`, the signer draws their signature; `simple-electronic-signature`, the signed document is sealed with a Simple Electronic Signature; `draw-simple-electronic-signature`, both. Null for the organization's signing settings. The two with a Simple Electronic Signature need it on the pricing plan; without it, the request is refused with a 422.","example":"draw-simple-electronic-signature"}}},"name":{"type":"string","description":"Document name","example":"Invoice 123","minLength":1,"maxLength":128},"output":{"description":"Response format. `url` returns a public URL to the stored document; `viewer` returns a public URL to the PDF viewer.","type":"string","enum":["url","viewer"],"default":"url","example":"url"}}}},"required":["requestBody"]},
    method: "post",
    pathTemplate: "/documents",
    executionParameters: [],
    requestBodyContentType: "application/json",
  }],
  ["generate_viewer_url", {
    name: "generate_viewer_url",
    description: `Returns a URL for a stored document, optionally with viewer prefill data. The prefill is encrypted server-side and embedded in the viewer URL, so the caller does not have to handle encryption. Prefill is only applied when \`output\` is \`viewer\`.
`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"},"requestBody":{"description":"Optional response format and viewer prefill data.","type":"object","properties":{"output":{"description":"Response format. `url` returns a public URL to the stored document; `viewer` returns a public URL to the PDF viewer (with encrypted prefill when provided).","type":"string","enum":["url","viewer"],"default":"url","example":"viewer"},"prefill":{"type":"object","description":"Viewer prefill data, encrypted into the viewer URL. Only applied when `output` is `viewer`.","properties":{"id_code":{"type":"string","maxLength":128},"first_name":{"type":"string","maxLength":128},"last_name":{"type":"string","maxLength":128},"email":{"type":"string","format":"email","maxLength":120},"signature_id":{"type":"string","maxLength":128},"editable":{"type":"boolean","default":true},"signature_type":{"type":["string","null"],"enum":["draw","simple-electronic-signature","draw-simple-electronic-signature",null],"description":"How the document is signed: `draw`, the signer draws their signature; `simple-electronic-signature`, the signed document is sealed with a Simple Electronic Signature; `draw-simple-electronic-signature`, both. Null for the organization's signing settings. The two with a Simple Electronic Signature need it on the pricing plan; without it, the request is refused with a 422.","example":"draw-simple-electronic-signature"}}}}}},"required":["publicId"]},
    method: "post",
    pathTemplate: "/documents/{publicId}",
    executionParameters: [{"name":"publicId","in":"path"}],
    requestBodyContentType: "application/json",
  }],
  ["get_document_actions", {
    name: "get_document_actions",
    description: `Returns a list of actions performed on a stored document`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"}},"required":["publicId"]},
    method: "get",
    pathTemplate: "/documents/{publicId}/actions",
    executionParameters: [{"name":"publicId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["get_document_signatures", {
    name: "get_document_signatures",
    description: `Reports on every digital signature a stored document carries: who signed,
when a timestamp authority attested it, whether the signed bytes are
unchanged and whether the certificate chains to a trusted root.

Facts are reported separately from the verdict, because a reader and a
validation library can disagree in both directions. \`status\` reduces them
to one answer, worst case first.

Each request consumes one credit. A request that reports \`unavailable\` —
signature validation not being enabled on the deployment — validates
nothing and is not charged.
`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"},"version":{"type":"string","description":"Which stored version to report on. A version identifier reports on that\nversion, `initial` on the document as first generated. Defaults to the\nlatest version. A version is always reported on as itself: reporting the\nlatest would describe bytes the caller is not holding.\n"}},"required":["publicId"]},
    method: "get",
    pathTemplate: "/documents/{publicId}/signatures",
    executionParameters: [{"name":"publicId","in":"path"},{"name":"version","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_document_versions", {
    name: "get_document_versions",
    description: `Returns a list of versions for a stored document`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"}},"required":["publicId"]},
    method: "get",
    pathTemplate: "/documents/{publicId}/versions",
    executionParameters: [{"name":"publicId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["open_form_builder", {
    name: "open_form_builder",
    description: `Creates a new Form Builder session and returns a URL that can be used to open the embeddable Form Builder for creating a new form.`,
    inputSchema: {"type":"object","properties":{}},
    method: "post",
    pathTemplate: "/forms/open",
    executionParameters: [],
    requestBodyContentType: undefined,
  }],
  ["open_form_builder_for_existing_form", {
    name: "open_form_builder_for_existing_form",
    description: `Creates a Form Builder session for editing an existing form and returns a URL that can be used to open the embeddable Form Builder.`,
    inputSchema: {"type":"object","properties":{"formId":{"type":"number","description":"Form unique identifier"}},"required":["formId"]},
    method: "post",
    pathTemplate: "/forms/{formId}/open",
    executionParameters: [{"name":"formId","in":"path"}],
    requestBodyContentType: undefined,
  }],
  ["get_template_library", {
    name: "get_template_library",
    description: `Returns a list of publicly available templates from the template library.
`,
    inputSchema: {"type":"object","properties":{"tags":{"type":"string","description":"Filter template by tags"}}},
    method: "get",
    pathTemplate: "/templates/library",
    executionParameters: [{"name":"tags","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_template_library_item", {
    name: "get_template_library_item",
    description: `Returns the template definition for a public template identified by its \`public_id\`.
`,
    inputSchema: {"type":"object","properties":{"publicId":{"type":"string","description":"Resource public id"},"images":{"type":"string","enum":["include","omit"],"default":"include","description":"`omit` replaces every file embedded in the definition with a short marker naming its type and size, such as `[omitted: image/png, 48 KB]`: an image given as a data URI (a component's `value`, a page's `backgroundImage`, an entry of `resources`) and the `backgroundPdf`. The rest of the definition is unchanged. A definition that still carries a marker cannot be saved: read the template with its images to change it, or change it with the template builder. `include`, the default, returns the definition whole.\n"}},"required":["publicId"]},
    method: "get",
    pathTemplate: "/templates/library/{publicId}",
    executionParameters: [{"name":"publicId","in":"path"},{"name":"images","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["get_template_library_items", {
    name: "get_template_library_items",
    description: `Returns the template definitions of up to 5 public templates in one call, in the order of \`ids\`. An unknown \`public_id\` answers 404.
Pass \`images\`: \`omit\` unless the images themselves are needed: five templates with their images can be too large to read. To base a new template on one, read that one with its images.
`,
    inputSchema: {"type":"object","properties":{"ids":{"type":"array","minItems":1,"maxItems":5,"uniqueItems":true,"items":{"type":"string"},"description":"The `public_id`s of the library templates to open, as get_template_library lists them: at most 5, each once."},"images":{"type":"string","enum":["include","omit"],"default":"include","description":"`omit` replaces every file embedded in the definition with a short marker naming its type and size, such as `[omitted: image/png, 48 KB]`: an image given as a data URI (a component's `value`, a page's `backgroundImage`, an entry of `resources`) and the `backgroundPdf`. The rest of the definition is unchanged. A definition that still carries a marker cannot be saved: read the template with its images to change it, or change it with the template builder. `include`, the default, returns the definition whole.\n"}},"required":["ids"]},
    method: "get",
    pathTemplate: "/templates/library/items",
    executionParameters: [{"name":"ids","in":"query"},{"name":"images","in":"query"}],
    requestBodyContentType: undefined,
  }],
  ["list_fonts", {
    name: "list_fonts",
    description: `Returns the fonts the workspace's templates can use, sorted by name. Use a font's \`id\` as a component's \`fontFamily\`: a font that is not in this list is drawn with Open Sans, so pick from it instead of guessing or rendering test documents.

Each font lists the styles it has glyphs of its own for (text in another style is drawn with the regular glyphs), and the Unicode blocks it has at least half of the characters of, with the share in percent. To check particular characters, such as another script, currency signs or symbols like ✓, pass them in \`covers\`: only the fonts that can draw every one of them are returned.
`,
    inputSchema: {"type":"object","properties":{"covers":{"type":"string","maxLength":1000,"description":"Text whose every character a font must have a glyph for, in its regular style, to be returned. Control characters are ignored."}}},
    method: "get",
    pathTemplate: "/fonts",
    executionParameters: [{"name":"covers","in":"query"}],
    requestBodyContentType: undefined,
  }],
]);
