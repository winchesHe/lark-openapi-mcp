import { McpTool } from '../../../../types';
import * as lark from '@larksuiteoapi/node-sdk';
import { z } from 'zod';

// Markdown parsing functions
function parseMarkdownToBlocks(markdown: string): any[] {
  const lines = markdown.split('\n');
  const blocks: any[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Skip empty lines
    if (!line.trim()) continue;
    
    // Handle headers
    if (line.startsWith('#')) {
      const level = line.match(/^#+/)?.[0].length || 1;
      const text = line.replace(/^#+\s*/, '');
      const blockType = Math.min(level + 2, 11); // 3-11 corresponds to Heading1-Heading9
      
      blocks.push({
        block_type: blockType,
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // Handle code blocks
    else if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i++; // Skip opening ```
      
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      
      blocks.push({
        block_type: 14, // Code block
        text: {
          elements: [{
            text_run: { content: codeLines.join('\n') }
          }],
          style: {
            language: 1 // PlainText, can be extended as needed
          }
        }
      });
    }
    // Handle quotes
    else if (line.startsWith('>')) {
      const text = line.replace(/^>\s*/, '');
      blocks.push({
        block_type: 15, // Quote block
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // Handle unordered lists
    else if (line.match(/^[\s]*[-*+]\s/)) {
      const text = line.replace(/^[\s]*[-*+]\s*/, '');
      blocks.push({
        block_type: 12, // Bullet list
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // Handle ordered lists
    else if (line.match(/^[\s]*\d+\.\s/)) {
      const text = line.replace(/^[\s]*\d+\.\s*/, '');
      blocks.push({
        block_type: 13, // Ordered list
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // Handle todo items
    else if (line.match(/^[\s]*-\s*\[[x\s]\]/i)) {
      const done = line.includes('[x]') || line.includes('[X]');
      const text = line.replace(/^[\s]*-\s*\[[x\s]\]\s*/i, '');
      blocks.push({
        block_type: 17, // Todo item
        text: {
          elements: [{
            text_run: { content: text }
          }],
          style: { done }
        }
      });
    }
    // Handle regular text (may contain inline formatting)
    else {
      blocks.push({
        block_type: 2, // Text block
        text: {
          elements: parseInlineMarkdown(line)
        }
      });
    }
  }
  
  return blocks;
}

// Parse inline Markdown formatting
function parseInlineMarkdown(text: string): any[] {
  const elements: any[] = [];
  let currentPos = 0;
  
  // Simple inline format parsing (bold, italic, inline code)
  const patterns = [
    { regex: /\*\*(.*?)\*\*/g, style: { bold: true } },
    { regex: /\*(.*?)\*/g, style: { italic: true } },
    { regex: /`(.*?)`/g, style: { inline_code: true } },
  ];
  
  let remaining = text;
  let hasFormatting = false;
  
  for (const pattern of patterns) {
    const matches = Array.from(remaining.matchAll(pattern.regex));
    if (matches.length > 0) {
      hasFormatting = true;
      break;
    }
  }
  
  if (!hasFormatting) {
    // No formatting, return plain text
    return [{ text_run: { content: text } }];
  }
  
  // Has formatting, perform parsing (simplified version, might need more complex parsing)
  // For simplicity, return plain text for now, can be optimized later
  return [{ text_run: { content: text } }];
}

// Tool name type
export type wikiBuiltinToolName = 'wiki.builtin.createDocument' | 'wiki.builtin.editDocument' | 'wiki.builtin.getSpaceInfo';

export const larkWikiBuiltinCreateDocumentTool: McpTool = {
  project: 'wiki',
  name: 'wiki.builtin.createDocument',
  accessTokens: ['user', 'tenant'],
  description: '[Feishu/Lark]-Docs-Wiki-Create Wiki Document-Create a new wiki document (node) in a specified wiki space with enhanced convenience features',
  schema: {
    data: z.object({
      space_id: z.string().describe('Wiki space ID where the document will be created. You can get this from wiki.v2.space.list or from the wiki URL'),
      title: z.string().describe('Title of the wiki document to create'),
      doc_type: z
        .enum(['docx', 'sheet', 'slides', 'bitable', 'mindnote'])
        .describe('Type of document to create. Options: docx (Rich text document), sheet (Spreadsheet), slides (Presentation), bitable (Database/Table), mindnote (Mind map)')
        .default('docx'),
      parent_node_token: z
        .string()
        .describe('Parent node token - the wiki node under which this document will be created. Leave empty to create at the root level of the wiki space')
        .optional(),
      node_type: z
        .enum(['origin', 'shortcut'])
        .describe('Node type - "origin" for actual document, "shortcut" for shortcut to existing document')
        .default('origin'),
      origin_node_token: z
        .string()
        .describe('Required only when creating a shortcut (node_type="shortcut") - the token of the original document this shortcut points to')
        .optional(),
      content: z
        .string()
        .describe('Initial document content. Supports plain text and Markdown format, will be converted to corresponding document blocks after creation')
        .optional(),
      content_format: z.enum(['text', 'markdown']).describe('Content format type. text: plain text, markdown: Markdown format').default('text').optional(),
    }),
    useUAT: z
      .boolean()
      .describe('Whether to use user identity for the request. Recommended to use true for creating documents in user spaces')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, title, doc_type, parent_node_token, node_type, origin_node_token, content, content_format } = params.data;

      // Validate shortcut requirements
      if (node_type === 'shortcut' && !origin_node_token) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: 'origin_node_token is required when creating a shortcut',
                code: 'MISSING_ORIGIN_NODE_TOKEN'
              })
            }
          ],
        };
      }

      // Map doc_type to the API expected format
      const objTypeMapping: Record<string, string> = {
        'docx': 'docx',
        'sheet': 'sheet', 
        'slides': 'slides',
        'bitable': 'bitable',
        'mindnote': 'mindnote'
      };

      const requestData = {
        obj_type: objTypeMapping[doc_type],
        title,
        node_type,
        ...(parent_node_token && { parent_node_token }),
        ...(origin_node_token && { origin_node_token }),
        ...(content && { content }),
      };

      // Call the wiki.v2.spaceNode.create API
      const response = userAccessToken && params.useUAT
        ? await client.wiki.v2.spaceNode.create({
            path: { space_id },
            data: requestData
          }, lark.withUserAccessToken(userAccessToken))
        : await client.wiki.v2.spaceNode.create({
            path: { space_id },
            data: requestData
          });

      if (response.data?.node) {
        const nodeData = response.data.node;
        
        // If content is provided and document type is docx, add content
        let contentResult = null;
        if (content && doc_type === 'docx' && nodeData.obj_token) {
          try {
            const children = content_format === 'markdown' ? parseMarkdownToBlocks(content) : [{
              block_type: 2,
              text: {
                elements: [{
                  text_run: { content: content }
                }]
              }
            }];
            
            const contentResponse = userAccessToken && params.useUAT
              ? await client.docx.v1.documentBlockChildren.create({
                  path: { 
                    document_id: nodeData.obj_token, 
                    block_id: nodeData.obj_token
                  },
                  data: { children }
                }, lark.withUserAccessToken(userAccessToken))
              : await client.docx.v1.documentBlockChildren.create({
                  path: { 
                    document_id: nodeData.obj_token, 
                    block_id: nodeData.obj_token
                  },
                  data: { children }
                });
                
            contentResult = {
              success: true,
              content_format: content_format || 'text',
              blocks_created: children.length,
              response: contentResponse.data
            };
          } catch (contentError: any) {
            contentResult = {
              success: false,
              error: contentError?.response?.data || contentError?.message || String(contentError)
            };
          }
        }
        
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                success: true,
                message: `Successfully created ${doc_type} wiki document: "${title}"${content ? ' and added content' : ''}`,
                data: {
                  node_token: nodeData.node_token,
                  obj_token: nodeData.obj_token,
                  title: nodeData.title,
                  obj_type: nodeData.obj_type,
                  parent_node_token: nodeData.parent_node_token,
                  node_type: nodeData.node_type,
                  space_id: space_id,
                  // Generate convenient URLs for the document
                  wiki_url: nodeData.node_token ? `https://open.feishu.cn/wiki/${nodeData.node_token}` : null,
                  edit_url: nodeData.obj_token && nodeData.obj_type ? 
                    `https://open.feishu.cn/${nodeData.obj_type}/${nodeData.obj_token}` : null,
                  // Content addition result
                  content_result: contentResult
                },
                raw_response: response.data
              })
            }
          ],
        };
      } else {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: 'Failed to create wiki document - unexpected response format',
                response: response.data ?? response
              })
            }
          ],
        };
      }
    } catch (error: any) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({
              error: 'Failed to create wiki document',
              details: error?.response?.data || error?.message || String(error),
              code: error?.response?.data?.code || 'UNKNOWN_ERROR'
            })
          }
        ],
      };
    }
  },
};

export const larkWikiBuiltinEditDocumentTool: McpTool = {
  project: 'wiki',
  name: 'wiki.builtin.editDocument',
  accessTokens: ['user', 'tenant'],
  description: '[Feishu/Lark]-Docs-Wiki-Edit Wiki Document-Edit existing wiki document title and content',
  schema: {
    data: z.object({
      space_id: z.string().describe('Wiki space ID where the document is located'),
      node_token: z.string().describe('Node token of the document to edit'),
      title: z.string().describe('New document title').optional(),
      content: z.string().describe('New document content. Supports plain text and Markdown format, will be added to existing content').optional(),
      content_format: z.enum(['text', 'markdown']).describe('Content format type. text: plain text, markdown: Markdown format').default('text').optional(),
    }),
    useUAT: z
      .boolean()
      .describe('Whether to use user identity for the request. Recommended to use true when editing documents')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, node_token, title, content, content_format } = params.data;

      // At least title or content must be provided
      if (!title && !content) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: 'Either title or content must be provided when editing document',
                code: 'MISSING_EDIT_DATA'
              })
            }
          ],
        };
      }

      const results = [];

      // Update title if provided
      if (title) {
        const titleResponse = userAccessToken && params.useUAT
          ? await client.wiki.v2.spaceNode.updateTitle({
              path: { space_id, node_token },
              data: { title }
            }, lark.withUserAccessToken(userAccessToken))
          : await client.wiki.v2.spaceNode.updateTitle({
              path: { space_id, node_token },
              data: { title }
            });
        
        results.push({
          action: 'update_title',
          success: true,
          title,
          response: titleResponse.data
        });
      }

      // Add content if provided
      if (content) {
        // First get node info to obtain obj_token
        const nodeResponse = userAccessToken && params.useUAT
          ? await client.wiki.v2.space.getNode({
              params: { token: node_token }
            }, lark.withUserAccessToken(userAccessToken))
          : await client.wiki.v2.space.getNode({
              params: { token: node_token }
            });

        if (nodeResponse.data?.node?.obj_token && nodeResponse.data?.node?.obj_type === 'docx') {
          const docToken = nodeResponse.data.node.obj_token;
          
          // Process content based on format
          const children = content_format === 'markdown' ? parseMarkdownToBlocks(content) : [{
            block_type: 2, // Text block type
            text: {
              elements: [{
                text_run: {
                  content: content
                }
              }]
            }
          }];
          
          // Add content block for docx documents
          const contentResponse = userAccessToken && params.useUAT
            ? await client.docx.v1.documentBlockChildren.create({
                path: { 
                  document_id: docToken, 
                  block_id: docToken // Use document root ID as parent block
                },
                data: { children }
              }, lark.withUserAccessToken(userAccessToken))
            : await client.docx.v1.documentBlockChildren.create({
                path: { 
                  document_id: docToken, 
                  block_id: docToken
                },
                data: { children }
              });

          results.push({
            action: 'add_content',
            success: true,
            content,
            content_format: content_format || 'text',
            blocks_created: children.length,
            obj_token: docToken,
            response: contentResponse.data
          });
        } else {
          results.push({
            action: 'add_content',
            success: false,
            error: 'Currently only supports adding content to docx type documents',
            obj_type: nodeResponse.data?.node?.obj_type
          });
        }
      }

      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({
              success: true,
              message: `Successfully edited wiki document`,
              data: {
                space_id,
                node_token,
                operations: results,
                edit_url: `https://open.feishu.cn/wiki/${node_token}`
              }
            })
          }
        ],
      };

    } catch (error: any) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({
              error: 'Failed to edit wiki document',
              details: error?.response?.data || error?.message || String(error),
              code: error?.response?.data?.code || 'UNKNOWN_ERROR'
            })
          }
        ],
      };
    }
  },
};

export const larkWikiBuiltinGetSpaceInfoTool: McpTool = {
  project: 'wiki',
  name: 'wiki.builtin.getSpaceInfo',
  accessTokens: ['user', 'tenant'],
  description: '[Feishu/Lark]-Docs-Wiki-Get Wiki Space Info-Get detailed information about a specified wiki space, including name, description, type, visibility, etc.',
  schema: {
    data: z.object({
      space_id: z.string().describe('Wiki space ID. You can get this from the wiki URL or through the wiki.v2.space.list interface'),
      lang: z
        .enum(['zh', 'id', 'de', 'en', 'es', 'fr', 'it', 'pt', 'vi', 'ru', 'hi', 'th', 'ko', 'ja', 'zh-HK', 'zh-TW'])
        .describe('Specify the display language for the returned document library name. Default is en (English)')
        .default('en')
        .optional(),
    }),
    useUAT: z
      .boolean()
      .describe('Whether to use user identity for the request. Recommended to use true when getting wiki space info')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, lang } = params.data;

      // Call wiki.v2.space.get API
      const response = userAccessToken && params.useUAT
        ? await client.wiki.v2.space.get({
            path: { space_id },
            ...(lang && { params: { lang } })
          }, lark.withUserAccessToken(userAccessToken))
        : await client.wiki.v2.space.get({
            path: { space_id },
            ...(lang && { params: { lang } })
          });

      if (response.data?.space) {
        const spaceData = response.data.space;
        
        // Convert space type and visibility to more friendly display
        const spaceTypeMap = {
          'person': 'Personal Space',
          'team': 'Team Space'
        };
        
        const visibilityMap = {
          'private': 'Private Space',
          'public': 'Public Space'
        };
        
        const openSharingMap = {
          'open': 'Sharing Enabled',
          'closed': 'Sharing Disabled'
        };

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                success: true,
                message: `Successfully retrieved wiki space information`,
                data: {
                  space_id: spaceData.space_id,
                  name: spaceData.name,
                  description: spaceData.description,
                  space_type: spaceData.space_type,
                  space_type_display: spaceTypeMap[spaceData.space_type as keyof typeof spaceTypeMap] || spaceData.space_type,
                  visibility: spaceData.visibility,
                  visibility_display: visibilityMap[spaceData.visibility as keyof typeof visibilityMap] || spaceData.visibility,
                  open_sharing: spaceData.open_sharing,
                  open_sharing_display: openSharingMap[spaceData.open_sharing as keyof typeof openSharingMap] || spaceData.open_sharing,
                  // Generate convenient URLs
                  wiki_url: `https://open.feishu.cn/wiki/spaces/${space_id}`,
                  settings_url: `https://open.feishu.cn/wiki/settings/${space_id}`,
                },
                raw_response: response.data
              })
            }
          ],
        };
      } else {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: 'Failed to get wiki space info - unexpected response format',
                response: response.data ?? response
              })
            }
          ],
        };
      }
    } catch (error: any) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({
              error: 'Failed to get wiki space information',
              details: error?.response?.data || error?.message || String(error),
              code: error?.response?.data?.code || 'UNKNOWN_ERROR',
              // Provide helpful hints for permission errors
              hint: error?.response?.data?.code === 99991663 ? 
                'May not have permission to access this wiki space. Please check if the space_id is correct or confirm if you are a member of the wiki space' : undefined
            })
          }
        ],
      };
    }
  },
};

export const wikiBuiltinTools = [larkWikiBuiltinCreateDocumentTool, larkWikiBuiltinEditDocumentTool, larkWikiBuiltinGetSpaceInfoTool];
