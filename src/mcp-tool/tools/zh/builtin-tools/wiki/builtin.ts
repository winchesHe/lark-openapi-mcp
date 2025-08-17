import { McpTool } from '../../../../types';
import * as lark from '@larksuiteoapi/node-sdk';
import { z } from 'zod';

// Tool name type
export type wikiBuiltinToolName = 'wiki.builtin.createDocument';

export const larkWikiBuiltinCreateDocumentTool: McpTool = {
  project: 'wiki',
  name: 'wiki.builtin.createDocument',
  accessTokens: ['user', 'tenant'],
  description: '[飞书/Lark]-文档-知识库-创建知识库文档-在指定的知识空间中创建新的知识库文档（节点），具有增强的便利功能',
  schema: {
    data: z.object({
      space_id: z.string().describe('要创建文档的知识空间ID。可以从wiki.v2.space.list或知识库URL中获取'),
      title: z.string().describe('要创建的知识库文档标题'),
      doc_type: z
        .enum(['docx', 'sheet', 'slides', 'bitable', 'mindnote'])
        .describe('要创建的文档类型。选项：docx（富文本文档），sheet（电子表格），slides（演示文稿），bitable（多维表格/数据库），mindnote（思维笔记）')
        .default('docx'),
      parent_node_token: z
        .string()
        .describe('父节点token - 此文档将在其下创建的知识库节点。留空则在知识空间根级别创建')
        .optional(),
      node_type: z
        .enum(['origin', 'shortcut'])
        .describe('节点类型 - "origin"表示实际文档，"shortcut"表示现有文档的快捷方式')
        .default('origin'),
      origin_node_token: z
        .string()
        .describe('仅在创建快捷方式时需要（node_type="shortcut"）- 此快捷方式指向的原始文档的token')
        .optional(),
    }),
    useUAT: z
      .boolean()
      .describe('是否使用用户身份进行请求。建议在用户空间中创建文档时使用true')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, title, doc_type, parent_node_token, node_type, origin_node_token } = params.data;

      // 验证快捷方式要求
      if (node_type === 'shortcut' && !origin_node_token) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: '创建快捷方式时需要origin_node_token',
                code: 'MISSING_ORIGIN_NODE_TOKEN'
              })
            }
          ],
        };
      }

      // 将doc_type映射到API期望的格式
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

      // 调用wiki.v2.spaceNode.create API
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
                message: `成功创建${doc_type}知识库文档："${title}"`,
                data: {
                  node_token: nodeData.node_token,
                  obj_token: nodeData.obj_token,
                  title: nodeData.title,
                  obj_type: nodeData.obj_type,
                  parent_node_token: nodeData.parent_node_token,
                  node_type: nodeData.node_type,
                  space_id: space_id,
                  // 为文档生成便利的URL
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
                error: '创建知识库文档失败 - 响应格式异常',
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
              error: '创建知识库文档失败',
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
