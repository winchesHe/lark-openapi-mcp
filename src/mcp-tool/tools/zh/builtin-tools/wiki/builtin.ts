import { McpTool } from '../../../../types';
import * as lark from '@larksuiteoapi/node-sdk';
import { z } from 'zod';

// Markdown 解析函数
function parseMarkdownToBlocks(markdown: string): any[] {
  const lines = markdown.split('\n');
  const blocks: any[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 跳过空行
    if (!line.trim()) continue;
    
    // 处理标题
    if (line.startsWith('#')) {
      const level = line.match(/^#+/)?.[0].length || 1;
      const text = line.replace(/^#+\s*/, '');
      const blockType = Math.min(level + 2, 11); // 3-11 对应 Heading1-Heading9
      
      blocks.push({
        block_type: blockType,
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // 处理代码块
    else if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i++; // 跳过开始的 ```
      
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      
      blocks.push({
        block_type: 14, // 代码块
        text: {
          elements: [{
            text_run: { content: codeLines.join('\n') }
          }],
          style: {
            language: 1 // PlainText，可以根据需要扩展
          }
        }
      });
    }
    // 处理引用
    else if (line.startsWith('>')) {
      const text = line.replace(/^>\s*/, '');
      blocks.push({
        block_type: 15, // 引用块
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // 处理无序列表
    else if (line.match(/^[\s]*[-*+]\s/)) {
      const text = line.replace(/^[\s]*[-*+]\s*/, '');
      blocks.push({
        block_type: 12, // 无序列表
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // 处理有序列表
    else if (line.match(/^[\s]*\d+\.\s/)) {
      const text = line.replace(/^[\s]*\d+\.\s*/, '');
      blocks.push({
        block_type: 13, // 有序列表
        text: {
          elements: [{
            text_run: { content: text }
          }]
        }
      });
    }
    // 处理待办事项
    else if (line.match(/^[\s]*-\s*\[[x\s]\]/i)) {
      const done = line.includes('[x]') || line.includes('[X]');
      const text = line.replace(/^[\s]*-\s*\[[x\s]\]\s*/i, '');
      blocks.push({
        block_type: 17, // 待办事项
        text: {
          elements: [{
            text_run: { content: text }
          }],
          style: { done }
        }
      });
    }
    // 处理普通文本（可能包含行内格式）
    else {
      blocks.push({
        block_type: 2, // 文本块
        text: {
          elements: parseInlineMarkdown(line)
        }
      });
    }
  }
  
  return blocks;
}

// 解析行内 Markdown 格式
function parseInlineMarkdown(text: string): any[] {
  const elements: any[] = [];
  let currentPos = 0;
  
  // 简单的行内格式解析（加粗、斜体、行内代码）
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
    // 没有格式化，直接返回普通文本
    return [{ text_run: { content: text } }];
  }
  
  // 有格式化，进行解析（简化版本，实际可能需要更复杂的解析）
  // 这里为了简单起见，先返回普通文本，可以后续优化
  return [{ text_run: { content: text } }];
}

// Tool name type
export type wikiBuiltinToolName = 'wiki.builtin.createDocument' | 'wiki.builtin.editDocument' | 'wiki.builtin.getSpaceInfo';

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
      content: z
        .string()
        .describe('文档初始内容。支持纯文本和 Markdown 格式，创建后会转换为相应的文档块')
        .optional(),
      content_format: z.enum(['text', 'markdown']).describe('内容格式类型。text: 纯文本，markdown: Markdown格式').default('text').optional(),
    }),
    useUAT: z
      .boolean()
      .describe('是否使用用户身份进行请求。建议在用户空间中创建文档时使用true')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, title, doc_type, parent_node_token, node_type, origin_node_token, content, content_format } = params.data;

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
        ...(content && { content }),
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
        
        // 如果提供了内容且文档类型为docx，则添加内容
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
                message: `成功创建${doc_type}知识库文档："${title}"${content ? '并添加内容' : ''}`,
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
                    `https://open.feishu.cn/${nodeData.obj_type}/${nodeData.obj_token}` : null,
                  // 内容添加结果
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

export const larkWikiBuiltinEditDocumentTool: McpTool = {
  project: 'wiki',
  name: 'wiki.builtin.editDocument',
  accessTokens: ['user', 'tenant'],
  description: '[飞书/Lark]-文档-知识库-编辑知识库文档-编辑现有知识库文档的标题和内容',
  schema: {
    data: z.object({
      space_id: z.string().describe('文档所在的知识空间ID'),
      node_token: z.string().describe('要编辑的文档节点token'),
      title: z.string().describe('新的文档标题').optional(),
      content: z.string().describe('新的文档内容。支持纯文本和 Markdown 格式，会添加到现有内容').optional(),
      content_format: z.enum(['text', 'markdown']).describe('内容格式类型。text: 纯文本，markdown: Markdown格式').default('text').optional(),
    }),
    useUAT: z
      .boolean()
      .describe('是否使用用户身份进行请求。建议编辑文档时使用true')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, node_token, title, content, content_format } = params.data;

      // 至少需要提供标题或内容之一
      if (!title && !content) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                error: '编辑文档时必须提供标题或内容',
                code: 'MISSING_EDIT_DATA'
              })
            }
          ],
        };
      }

      const results = [];

      // 如果提供了标题，更新标题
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

      // 如果提供了内容，需要通过文档API添加内容
      if (content) {
        // 首先获取节点信息以获取obj_token
        const nodeResponse = userAccessToken && params.useUAT
          ? await client.wiki.v2.space.getNode({
              params: { token: node_token }
            }, lark.withUserAccessToken(userAccessToken))
          : await client.wiki.v2.space.getNode({
              params: { token: node_token }
            });

        if (nodeResponse.data?.node?.obj_token && nodeResponse.data?.node?.obj_type === 'docx') {
          const docToken = nodeResponse.data.node.obj_token;
          
          // 根据内容格式处理内容
          const children = content_format === 'markdown' ? parseMarkdownToBlocks(content) : [{
            block_type: 2, // 文本块类型
            text: {
              elements: [{
                text_run: {
                  content: content
                }
              }]
            }
          }];
          
          // 为新版文档添加内容块
          const contentResponse = userAccessToken && params.useUAT
            ? await client.docx.v1.documentBlockChildren.create({
                path: { 
                  document_id: docToken, 
                  block_id: docToken // 使用文档根ID作为父块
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
            error: '当前仅支持为docx类型文档添加内容',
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
              message: `成功编辑知识库文档`,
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
              error: '编辑知识库文档失败',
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
  description: '[飞书/Lark]-文档-知识库-获取知识空间信息-获取指定知识空间的详细信息，包括空间名称、描述、类型、可见性等',
  schema: {
    data: z.object({
      space_id: z.string().describe('知识空间ID。可以从知识库URL中获取，或者通过wiki.v2.space.list接口获取'),
      lang: z
        .enum(['zh', 'id', 'de', 'en', 'es', 'fr', 'it', 'pt', 'vi', 'ru', 'hi', 'th', 'ko', 'ja', 'zh-HK', 'zh-TW'])
        .describe('指定返回的文档库名称展示语言。默认为zh（简体中文）')
        .default('zh')
        .optional(),
    }),
    useUAT: z
      .boolean()
      .describe('是否使用用户身份进行请求。建议获取知识空间信息时使用true')
      .default(true),
  },
  customHandler: async (client, params, options): Promise<any> => {
    try {
      const { userAccessToken } = options || {};
      const { space_id, lang } = params.data;

      // 调用wiki.v2.space.get API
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
        
        // 转换空间类型和可见性为更友好的显示
        const spaceTypeMap = {
          'person': '个人空间',
          'team': '团队空间'
        };
        
        const visibilityMap = {
          'private': '私有空间',
          'public': '公开空间'
        };
        
        const openSharingMap = {
          'open': '开放分享',
          'closed': '关闭分享'
        };

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                success: true,
                message: `成功获取知识空间信息`,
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
                  // 生成便利的URL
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
                error: '获取知识空间信息失败 - 响应格式异常',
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
              error: '获取知识空间信息失败',
              details: error?.response?.data || error?.message || String(error),
              code: error?.response?.data?.code || 'UNKNOWN_ERROR',
              // 如果是权限错误，提供一些有用的提示
              hint: error?.response?.data?.code === 99991663 ? 
                '可能没有访问该知识空间的权限，请检查space_id是否正确，或确认是否为知识空间成员' : undefined
            })
          }
        ],
      };
    }
  },
};

export const wikiBuiltinTools = [larkWikiBuiltinCreateDocumentTool, larkWikiBuiltinEditDocumentTool, larkWikiBuiltinGetSpaceInfoTool];
