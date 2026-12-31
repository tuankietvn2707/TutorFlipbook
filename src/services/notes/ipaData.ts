export interface IpaGroup {
  id: string;
  label: string;
  symbols: string[];
}

export const IPA_GROUPS: IpaGroup[] = [
  {
    id: 'short-vowels',
    label: 'Nguyên âm ngắn (Short vowels)',
    symbols: ['ɪ', 'ʊ', 'e', 'æ', 'ə', 'ʌ', 'ɒ']
  },
  {
    id: 'long-vowels',
    label: 'Nguyên âm dài (Long vowels)',
    symbols: ['iː', 'uː', 'ɜː', 'ɑː', 'ɔː']
  },
  {
    id: 'diphthongs',
    label: 'Nguyên âm đôi (Diphthongs)',
    symbols: ['eɪ', 'aɪ', 'ɔɪ', 'əʊ', 'aʊ', 'ɪə', 'eə', 'ʊə']
  },
  {
    id: 'consonants',
    label: 'Phụ âm thường dùng (Consonants)',
    symbols: ['θ', 'ð', 'ʃ', 'ʒ', 'tʃ', 'dʒ', 'ŋ', 'j', 'w', 'r']
  },
  {
    id: 'stress',
    label: 'Trọng âm & Dấu (Stress marks)',
    symbols: ['ˈ', 'ˌ', 'ː', '/', '.']
  }
];

export const TEACHING_TEXT_COLORS = [
  { name: 'Nội dung chính (Navy)', color: '#172033' },
  { name: 'Từ vựng (Xanh dương)', color: '#2563EB' },
  { name: 'Lỗi sai (Đỏ)', color: '#DC2626' },
  { name: 'Đáp án đúng (Xanh lá)', color: '#059669' },
  { name: 'Ngữ pháp (Tím)', color: '#7C3AED' },
  { name: 'Cần chú ý (Cam)', color: '#EA580C' }
];

export const TEACHING_HIGHLIGHT_COLORS = [
  { name: 'Vàng nhạt (Highlight)', color: '#FEF08A' },
  { name: 'Xanh lá nhạt', color: '#BBF7D0' },
  { name: 'Xanh dương nhạt', color: '#BFDBFE' },
  { name: 'Hồng nhạt (Lỗi sai)', color: '#FECDD3' },
  { name: 'Tím nhạt (Ngữ pháp)', color: '#E9D5FF' },
  { name: 'Xóa nền', color: 'transparent' }
];

export function pushRecentIpa(current: string[], symbol: string, max = 10): string[] {
  const clean = symbol.trim();
  if (!clean) return current;
  return [clean, ...current.filter(s => s !== clean)].slice(0, max);
}
