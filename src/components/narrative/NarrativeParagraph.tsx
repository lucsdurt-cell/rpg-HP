import { cn } from '@/utils/cn';

export function NarrativeParagraph({ text, dropCap = false }: { text: string; dropCap?: boolean }) {
  return <p className={cn('text-pretty', dropCap && 'ww-dropcap')}>{text}</p>;
}
