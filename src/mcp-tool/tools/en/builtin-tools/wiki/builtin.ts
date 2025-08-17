import { McpTool } from '../../../../types';
import * as lark from '@larksuiteoapi/node-sdk';
import { z } from 'zod';

// Tool name type
export type wikiBuiltinToolName = 'wiki.builtin.createDocument';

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
    }),
    useUAT: z
      .boolean()
      .describe('Whether to use user identity for the request. Recommended to use true for creating documents in user spaces')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, title, doc_type, parent_node_token, node_type, origin_node_token } = params.data;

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
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                success: true,
                message: `Successfully created ${doc_type} wiki document: "${title}"`,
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
                    `https://open.feishu.cn/${nodeData.obj_type}/${nodeData.obj_token}` : null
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

export const wikiBuiltinTools = [larkWikiBuiltinCreateDocumentTool];
