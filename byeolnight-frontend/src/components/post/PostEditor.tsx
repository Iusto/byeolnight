import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { useTranslation } from 'react-i18next';
import type { FileDto } from '../../types/file';
import { editorExtensions } from './editorExtensions';
import { imageMarkdown, needsMarkdownMode } from './postMarkdown';
import '../../styles/post-editor.css';

interface PostEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export interface PostEditorHandle {
  insertImage: (file: FileDto) => boolean;
}

function EditorToolbar({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: editor.getAttributes('heading').level || 0,
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      strike: editor.isActive('strike'),
      quote: editor.isActive('blockquote'),
      bullet: editor.isActive('bulletList'),
      ordered: editor.isActive('orderedList'),
      task: editor.isActive('taskList'),
      table: editor.isActive('table'),
    }),
  });

  const button = (key: string, icon: React.ReactNode, action: () => void, active?: boolean) => (
    <button
      type="button"
      title={t(`editor.${key}`)}
      aria-label={t(`editor.${key}`)}
      aria-pressed={active}
      onMouseDown={event => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </button>
  );

  return (
    <div className="editor-toolbar" role="group" aria-label={t('editor.format')}>
      <select
        aria-label={t('editor.heading')}
        value={state.heading}
        onChange={event => {
          const level = Number(event.target.value) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
          if (level) editor.chain().focus().setHeading({ level }).run();
          else editor.chain().focus().setParagraph().run();
        }}
      >
        <option value="0">{t('editor.paragraph')}</option>
        {[1, 2, 3, 4, 5, 6].map(level => (
          <option key={level} value={level}>{t('editor.heading')} {level}</option>
        ))}
      </select>
      {button('bold', <b>B</b>, () => editor.chain().focus().toggleBold().run(), state.bold)}
      {button('italic', <i>I</i>, () => editor.chain().focus().toggleItalic().run(), state.italic)}
      {button('strike', <s>S</s>, () => editor.chain().focus().toggleStrike().run(), state.strike)}
      {button('line', '―', () => editor.chain().focus().setHorizontalRule().run())}
      {button('quote', '❞', () => editor.chain().focus().toggleBlockquote().run(), state.quote)}
      {button('bullet', '•≡', () => editor.chain().focus().toggleBulletList().run(), state.bullet)}
      {button('ordered', '1≡', () => editor.chain().focus().toggleOrderedList().run(), state.ordered)}
      {button('task', '☑', () => editor.chain().focus().toggleTaskList().run(), state.task)}
      {state.table ? (
        <>
          {button('add_row', t('editor.add_row'), () => editor.chain().focus().addRowAfter().run())}
          {button('add_column', t('editor.add_column'), () => editor.chain().focus().addColumnAfter().run())}
          {button('remove_row', t('editor.remove_row'), () => editor.chain().focus().deleteRow().run())}
          {button('remove_column', t('editor.remove_column'), () => editor.chain().focus().deleteColumn().run())}
          {button('remove_table', t('editor.remove_table'), () => editor.chain().focus().deleteTable().run())}
        </>
      ) : button('table', '▦', () => editor.chain().focus().insertTable({ rows: 3, cols: 3 }).run())}
      {button('undo', '↶', () => editor.chain().focus().undo().run())}
      {button('redo', '↷', () => editor.chain().focus().redo().run())}
    </div>
  );
}

const VisualEditor = forwardRef<PostEditorHandle, PostEditorProps>(({ value, onChange }, ref) => {
  const { t } = useTranslation();
  const lastMarkdown = useRef(value);
  const editor = useEditor({
    extensions: editorExtensions(t('home.content_placeholder'), () => t('post.resize_image')),
    content: value,
    contentType: 'markdown',
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('post.content') } },
    // 실제 편집 전에는 파서가 정규화한 문자열로 원문을 바꾸지 않는다.
    onUpdate({ editor }) {
      lastMarkdown.current = editor.getMarkdown();
      onChange(lastMarkdown.current);
    },
  });

  // 썸네일 삭제처럼 편집기 밖에서 수정된 본문만 반영한다.
  useEffect(() => {
    if (!editor || lastMarkdown.current === value) return;
    lastMarkdown.current = value;
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false });
  }, [editor, value]);

  useImperativeHandle(ref, () => ({
    insertImage: file => editor?.chain().focus().setImage({ src: file.url, alt: file.originalName }).run() ?? false,
  }), [editor]);

  return (
    <>
      {editor && <EditorToolbar editor={editor} />}
      <EditorContent editor={editor} className="editor-body" />
    </>
  );
});

const PostEditor = forwardRef<PostEditorHandle, PostEditorProps>(({ value, onChange }, ref) => {
  const { t } = useTranslation();
  const [sourceMode, setSourceMode] = useState(() => needsMarkdownMode(value));
  const visual = useRef<PostEditorHandle>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const sourceOnly = sourceMode && needsMarkdownMode(value);

  useImperativeHandle(ref, () => ({
    insertImage(file) {
      const textarea = source.current;
      if (!textarea) return visual.current?.insertImage(file) ?? false;
      textarea.setRangeText(imageMarkdown(file.url, file.originalName), textarea.selectionStart, textarea.selectionEnd, 'end');
      onChange(textarea.value);
      textarea.focus();
      return true;
    },
  }), [onChange]);

  return (
    <div className="post-editor">
      <div className="editor-modes">
        <button type="button" aria-pressed={!sourceMode} disabled={sourceOnly} onClick={() => setSourceMode(false)}>
          {t('editor.visual')}
        </button>
        <button type="button" aria-pressed={sourceMode} onClick={() => setSourceMode(true)}>Markdown</button>
        {sourceOnly && <span>{t('editor.source_only')}</span>}
      </div>
      {sourceMode ? (
        <textarea
          ref={source}
          className="editor-body font-mono"
          value={value}
          placeholder={t('home.content_placeholder')}
          aria-label={t('post.content')}
          onChange={event => onChange(event.target.value)}
        />
      ) : <VisualEditor ref={visual} value={value} onChange={onChange} />}
    </div>
  );
});

export default PostEditor;
