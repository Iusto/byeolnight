import { fromMarkdown } from 'mdast-util-from-markdown';
import { parseFragment } from 'parse5';
import { visit } from 'unist-util-visit';
import type { FileDto } from '../../types/file';
import { isValidImageUrl } from '../../utils/imageUtils';

export function imageMarkdown(src: string, alt?: string | null, title?: string | null) {
  const label = (alt || '').replace(/[\\[\]]/g, '\\$&').replace(/[\r\n]+/g, ' ');
  const destination = /[()\s]/.test(src) ? `<${src}>` : src;
  const suffix = title ? ` "${title.replace(/[\\"]/g, '\\$&')}"` : '';
  return `![${label}](${destination}${suffix})`;
}

// HTML, 참조형 링크와 링크 안의 이미지는 변환 시 원문이 사라질 수 있다.
export function needsMarkdownMode(content: string) {
  let requiresSource = false;
  visit(fromMarkdown(content), node => {
    if ((node.type === 'html' && !/^<br\s*\/?>$/i.test(node.value)) || node.type === 'definition') {
      requiresSource = true;
    }
    if (node.type === 'link') visit(node, 'image', () => { requiresSource = true; });
  });
  return requiresSource;
}

export function getMarkdownImages(content: string) {
  const images: { url: string; start: number; end: number }[] = [];
  const tree = fromMarkdown(content);
  const definitions = new Map<string, string>();
  visit(tree, 'definition', node => {
    if (!definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
  });

  visit(tree, (node, _, parent) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;

    if (node.type === 'image' || node.type === 'imageReference') {
      const url = node.type === 'image' ? node.url : definitions.get(node.identifier);
      if (!url || !isValidImageUrl(url)) return;
      const wrapper = parent?.type === 'link' && parent.children.length === 1 ? parent.position : null;
      images.push({ url, start: wrapper?.start.offset ?? start, end: wrapper?.end.offset ?? end });
    }

    // HTML 블록에서도 해당 img 태그만 지우도록 원문의 위치를 기록한다.
    if (node.type === 'html' && /<img\b/i.test(node.value)) {
      const fragment = parseFragment(content.slice(start, end), { sourceCodeLocationInfo: true });
      const nodes = [...fragment.childNodes];
      for (const element of nodes) {
        if (!('tagName' in element)) continue;
        nodes.push(...element.childNodes);
        if (element.tagName !== 'img' || !element.sourceCodeLocation) continue;
        const url = element.attrs.find(attr => attr.name === 'src')?.value;
        if (!url || !isValidImageUrl(url)) continue;
        const { startOffset, endOffset } = element.sourceCodeLocation;
        images.push({ url, start: start + startOffset, end: start + endOffset });
      }
    }
  });
  return images.sort((a, b) => a.start - b.start);
}

// 상세 조회는 파일 ID, 업로드 응답은 S3 키를 반환한다. 외부 이미지의 쿼리는 식별자의 일부다.
const isAttachment = (file: FileDto) => Boolean(file.s3Key?.trim() || file.id);
const imagePath = (url: string) => url.split(/[?#]/, 1)[0];

export function removeMarkdownImage(content: string, file: FileDto) {
  // 뒤에서부터 지워 앞쪽 이미지의 위치를 보존한다.
  for (const image of getMarkdownImages(content).reverse()) {
    if (image.url === file.url || (isAttachment(file) && imagePath(image.url) === imagePath(file.url))) {
      content = content.slice(0, image.start) + content.slice(image.end);
    }
  }
  return content;
}

export function mergeImages(images: FileDto[]) {
  const byUrl = new Map<string, FileDto>();
  const attachedPaths = new Set(images.filter(isAttachment).map(image => imagePath(image.url)));
  for (const image of images) {
    if (!isAttachment(image) && attachedPaths.has(imagePath(image.url))) continue;
    const previous = byUrl.get(image.url);
    if (!previous || (!previous.s3Key && image.s3Key)) byUrl.set(image.url, image);
  }
  return Array.from(byUrl.values());
}

// 서버는 요청에서 빠진 기존 첨부를 S3에서도 지운다. 본문 밖의 기존 첨부도 명시적 삭제 전까지 유지한다.
export function usedImages(catalog: FileDto[], content: string, originalAttachments: Set<string>) {
  if (!catalog.length) return [];
  const referenced = new Set(getMarkdownImages(content).map(image => image.url));
  const paths = new Set(Array.from(referenced, imagePath));
  return catalog.filter(image => referenced.has(image.url) || originalAttachments.has(image.url)
    || (isAttachment(image) && paths.has(imagePath(image.url))));
}
