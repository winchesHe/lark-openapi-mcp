# New Wiki Document Creation Tool

## Overview

I have successfully created a new builtin tool for creating wiki documents in Feishu/Lark, based on the Feishu OpenAPI documentation for the `wiki.v2.spaceNode.create` endpoint. This tool provides enhanced convenience features compared to the raw API tool.

## Tool Details

**Tool Name:** `wiki.builtin.createDocument`
**Project:** `wiki`
**Access Tokens:** `user`, `tenant` (supports both user and tenant access tokens)

## Features

### Enhanced User Experience
- **Simplified Parameters:** More intuitive parameter names and descriptions
- **Smart Defaults:** Default values for common use cases (e.g., `doc_type: 'docx'`, `node_type: 'origin'`)
- **Better Validation:** Client-side validation for shortcut requirements
- **Convenient URLs:** Automatically generates wiki and edit URLs in the response

### Supported Document Types
- `docx` - Rich text document (default)
- `sheet` - Spreadsheet
- `slides` - Presentation  
- `bitable` - Database/Multi-dimensional table
- `mindnote` - Mind map

### Parameters

```json
{
  "space_id": "string (required)", // Wiki space ID
  "title": "string (required)", // Document title
  "doc_type": "docx|sheet|slides|bitable|mindnote", // Document type (default: docx)
  "parent_node_token": "string (optional)", // Parent node (empty = root level)
  "node_type": "origin|shortcut", // Node type (default: origin)
  "origin_node_token": "string (optional)", // Required only for shortcuts
  "useUAT": "boolean (default: true)" // Use user access token
}
```

### Response Format

The tool returns a structured response with:
- Success status and message
- Complete node information (tokens, IDs, etc.)
- Convenient URLs for accessing the created document
- Raw API response for advanced use cases

```json
{
  "success": true,
  "message": "Successfully created docx wiki document: \"My Document\"",
  "data": {
    "node_token": "...",
    "obj_token": "...", 
    "title": "My Document",
    "obj_type": "docx",
    "space_id": "...",
    "wiki_url": "https://open.feishu.cn/wiki/...",
    "edit_url": "https://open.feishu.cn/docx/..."
  },
  "raw_response": { /* Full API response */ }
}
```

## Integration

### Tool Availability
The tool is now available in both English and Chinese versions and is automatically included in:
- `preset.light` - Light preset with common tools
- `preset.doc.default` - Document-related tools preset  
- `preset.default` - Default comprehensive preset

### File Structure Created
```
src/mcp-tool/tools/
├── en/builtin-tools/wiki/builtin.ts     # English version
├── zh/builtin-tools/wiki/builtin.ts     # Chinese version
└── [updated index files for integration]
```

### Usage Example

When the MCP server is configured with this tool, AI assistants can create wiki documents by calling:

```json
{
  "tool": "wiki.builtin.createDocument",
  "arguments": {
    "space_id": "7123456789",
    "title": "My New Document", 
    "doc_type": "docx",
    "useUAT": true
  }
}
```

## Benefits Over Raw API

1. **Better User Experience**: More descriptive parameters and validation
2. **Smart Defaults**: Reduces parameter complexity for common cases
3. **Enhanced Responses**: Includes convenient URLs and formatted output
4. **Error Handling**: Improved error messages and validation
5. **Multi-language Support**: Available in both English and Chinese
6. **Preset Integration**: Automatically available in relevant tool presets

## Testing

The tool has been successfully:
- ✅ Compiled without TypeScript errors
- ✅ Integrated into the builtin tools system
- ✅ Added to relevant presets (light, doc.default, default)
- ✅ Exported in both English and Chinese versions
- ✅ Verified to be discoverable by the MCP system

The implementation follows the established patterns in the codebase and is ready for production use.

## API Reference

This tool is based on the Feishu OpenAPI endpoint:
- **API:** `POST /open-apis/wiki/v2/spaces/{space_id}/nodes`
- **Documentation:** https://open.feishu.cn/document/server-docs/docs/wiki-v2/space-node/create
- **SDK Method:** `client.wiki.v2.spaceNode.create`
