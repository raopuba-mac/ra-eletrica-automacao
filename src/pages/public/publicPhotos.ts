// Licensed illustrative stock photographs (Pexels). These are not RA project records.
// The CDN delivers original photographic detail at the requested width, rather
// than enlarging the previous reference mockup crops.
const photo = (id: number, width = 1000) => 'https://images.pexels.com/photos/' + id + '/pexels-photo-' + id + '.jpeg?auto=compress&cs=tinysrgb&w=' + width;
export const PUBLIC_PHOTOS = {
  hero: photo(13752348, 1600),
  eletrica: photo(257736),
  automacao: photo(31234947),
  cftv: photo(207574),
  redes: photo(4657256),
  projetos: photo(4792483),
};
export const PUBLIC_EXAMPLES = [
  { title: 'Instalações elétricas', category: 'Elétrica', image: PUBLIC_PHOTOS.eletrica },
  { title: 'Automação residencial', category: 'Automação', image: PUBLIC_PHOTOS.automacao },
  { title: 'Segurança eletrônica', category: 'Segurança Eletrônica', image: PUBLIC_PHOTOS.cftv },
  { title: 'Redes e infraestrutura', category: 'Redes', image: PUBLIC_PHOTOS.redes },
];
export function projectGroup(value: unknown): string {
  const label = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/cftv|seguran|camer|cerca|concertina|acesso|alarme/.test(label)) return 'Segurança Eletrônica';
  if (/autom|portao|portoes|iluminacao inteligente/.test(label)) return 'Automação';
  if (/rede|wifi|wi-fi|infraestrutura|cabeamento|vdi/.test(label)) return 'Redes';
  if (/eletri|quadro|disjuntor|projeto|reparo/.test(label)) return 'Elétrica';
  return 'Outros';
}
export function illustrativePhoto(category: unknown): string {
  return PUBLIC_EXAMPLES.find(item => item.category === projectGroup(category))?.image || PUBLIC_PHOTOS.projetos;
}
