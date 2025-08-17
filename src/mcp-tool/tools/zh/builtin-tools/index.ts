import { docxBuiltinToolName, docxBuiltinTools } from './docx/builtin';
import { imBuiltinToolName, imBuiltinTools } from './im/buildin';
import { wikiBuiltinToolName, wikiBuiltinTools } from './wiki/builtin';

export const BuiltinTools = [...docxBuiltinTools, ...imBuiltinTools, ...wikiBuiltinTools];

export type BuiltinToolName = docxBuiltinToolName | imBuiltinToolName | wikiBuiltinToolName;
