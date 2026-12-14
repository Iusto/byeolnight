import { TaskItem, TaskList } from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import createImageResizePlugin from './imageResizePlugin';

// 기본 변환기는 이미지 하나뿐인 문단을 블록 이미지로 바꾼다.
// 본문 중간의 이미지와 같은 인라인 노드로 저장하므로 문단을 유지한다.
const PostParagraph = Paragraph.extend({
  parseMarkdown(token, helpers) {
    if (token.tokens?.length === 1 && token.tokens[0].type === 'image') {
      return helpers.createNode('paragraph', undefined, helpers.parseInline(token.tokens));
    }
    return this.parent!(token, helpers);
  },
});

export function editorExtensions(placeholder: string, resizeLabel: () => string) {
  return [
    StarterKit.configure({
      link: { openOnClick: false, defaultProtocol: 'https' },
      paragraph: false,
      trailingNode: false,
      underline: false,
    }),
    PostParagraph,
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit,
    Placeholder.configure({ placeholder }),
    createImageResizePlugin(resizeLabel),
    Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  ];
}
