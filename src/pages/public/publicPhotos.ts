// Full-resolution photographs approved by RA; illustrative, not client project records.
export const PUBLIC_PHOTOS = {
  hero: '/ra-site/hero.webp?v=2',
  eletrica: '/ra-site/eletrica.webp?v=2',
  automacao: '/ra-site/automacao.webp?v=2',
  cftv: '/ra-site/cftv.webp?v=2',
  redes: '/ra-site/redes.webp?v=2',
  projetos: '/ra-site/projetos.webp?v=2',
};
export const PUBLIC_EXAMPLES = [
  { title: 'Instalações elétricas', category: 'Instalações Elétricas', image: PUBLIC_PHOTOS.eletrica },
  { title: 'Automação residencial', category: 'Automação', image: PUBLIC_PHOTOS.automacao },
  { title: 'Segurança eletrônica', category: 'Segurança Eletrônica', image: PUBLIC_PHOTOS.cftv },
  { title: 'Redes e infraestrutura', category: 'Redes', image: PUBLIC_PHOTOS.redes },
];
export function projectGroup(value: unknown): string {
  const label = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/cftv|seguran|camer|cerca|concertina|acesso|alarme/.test(label)) return 'Segurança Eletrônica';
  if (/autom|portao|portoes|iluminacao inteligente/.test(label)) return 'Automação';
  if (/rede|wifi|wi-fi|infraestrutura|cabeamento|vdi/.test(label)) return 'Redes';
  if (/eletri|quadro|disjuntor|projeto|reparo/.test(label)) return 'Instalações Elétricas';
  return 'Outros';
}
export function illustrativePhoto(category: unknown): string {
  return PUBLIC_EXAMPLES.find(item => item.category === projectGroup(category))?.image || PUBLIC_PHOTOS.projetos;
}
