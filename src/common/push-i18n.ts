/**
 * Traduções dos textos de push enviados pelo servidor.
 * A chave é o texto em português (com {placeholders}); se não houver
 * tradução, o texto em português é usado.
 */
export type PushLang = 'pt-BR' | 'en-US' | 'es-ES';

export function normalizePushLang(lang?: string | null): PushLang {
  const l = String(lang || '').toLowerCase();
  if (l.startsWith('en')) return 'en-US';
  if (l.startsWith('es')) return 'es-ES';
  return 'pt-BR';
}

type Dict = Record<string, string>;

const EN: Dict = {
  'Alguém': 'Someone',
  'um livro': 'a book',
  'um desafio': 'a challenge',
  'uma comunidade': 'a community',
  'Novo seguidor': 'New follower',
  '{sender} começou a te seguir 👋': '{sender} started following you 👋',
  'Interesse em Empréstimo': 'Loan request',
  '{sender} tem interesse em "{book}"': '{sender} is interested in "{book}"',
  '{sender} tem interesse em um dos seus livros 📚': '{sender} is interested in one of your books 📚',
  'Empréstimo aprovado': 'Loan approved',
  '{sender} aprovou o empréstimo de {book}': '{sender} approved the loan of {book}',
  'Lembrete de devolução': 'Return reminder',
  'Hora de devolver {book} ⏰': 'Time to return {book} ⏰',
  'Novo convite de desafio': 'New challenge invite',
  '{sender} convidou você para participar de {challenge}': '{sender} invited you to join {challenge}',
  'Convite aceito': 'Invite accepted',
  '{sender} aceitou participar de {challenge}': '{sender} accepted to join {challenge}',
  'Convite recusado': 'Invite declined',
  '{sender} recusou participar de {challenge}': '{sender} declined to join {challenge}',
  '📖 Novidade em {challenge}': '📖 New in {challenge}',
  '{sender} fez uma nova publicação em {challenge}': '{sender} posted in {challenge}',
  '👥 Novidade em {community}': '👥 New in {community}',
  '{sender} fez uma nova publicação em {community}': '{sender} posted in {community}',
  '👥 Convite para comunidade': '👥 Community invite',
  '{sender} convidou você para participar de {community}': '{sender} invited you to join {community}',
  '👥 Novo membro': '👥 New member',
  '{sender} entrou na comunidade {community}': '{sender} joined the community {community}',
  '👥 Solicitação de entrada': '👥 Join request',
  '{sender} solicitou entrar em {community}': '{sender} asked to join {community}',
  '✅ Solicitação aprovada': '✅ Request approved',
  'Sua entrada em {community} foi aprovada!': 'Your request to join {community} was approved!',
  'Solicitação recusada': 'Request declined',
  'Sua entrada em {community} não foi aprovada.': 'Your request to join {community} was not approved.',
  'Você é moderador! 🎉': 'You are a moderator! 🎉',
  '{sender} te promoveu a moderador de {community}': '{sender} made you a moderator of {community}',
  'Moderação removida': 'Moderator role removed',
  'Você não é mais moderador de {community}': 'You are no longer a moderator of {community}',
  'Removido da comunidade': 'Removed from community',
  'Você foi removido de {community}': 'You were removed from {community}',
  '💬 Novo comentário': '💬 New comment',
  '{sender} comentou no seu post em {community}': '{sender} commented on your post in {community}',
  '🎉 Seu convite deu certo': '🎉 Your invite worked',
  '{sender} entrou no MyLibrary com o seu convite!': '{sender} joined MyLibrary with your invite!',
  'Você tem uma nova notificação': 'You have a new notification',
  // engajamento
  '🔥 {days} dias seguidos!': '🔥 {days} days in a row!',
  '{hi}sua sequência de leitura acaba hoje. Leia algumas páginas e registre no app para manter.':
    '{hi}your reading streak ends today. Read a few pages and log them in the app to keep it.',
  '{hi}você parou na página {page}. Que tal mais 10 páginas hoje?':
    '{hi}you stopped on page {page}. How about 10 more pages today?',
  '{hi}que tal começar hoje? 10 páginas já contam para sua sequência.':
    '{hi}how about starting today? 10 pages already count toward your streak.',
  'Separamos livros de {genre} para você': 'We picked {genre} books for you',
  'Sua estante está esperando 📚': 'Your shelf is waiting 📚',
  'Toque em uma indicação e em "Quero ler": leva 5 segundos para colocar o primeiro livro na estante.':
    'Tap a suggestion and then "Want to read": it takes 5 seconds to add your first book to the shelf.',
  'Sua semana: {pages} páginas 📈': 'Your week: {pages} pages 📈',
  '{hi}veja seu progresso, seus selos e o ranking entre amigos.':
    '{hi}check your progress, your badges and the ranking among friends.',
  'Ganhe {xp} XP por amigo 🎁': 'Earn {xp} XP per friend 🎁',
  'Convide quem gosta de ler: vocês passam a se seguir e os dois ganham XP.':
    'Invite people who love reading: you will follow each other and both earn XP.',
};

const ES: Dict = {
  'Alguém': 'Alguien',
  'um livro': 'un libro',
  'um desafio': 'un desafío',
  'uma comunidade': 'una comunidad',
  'Novo seguidor': 'Nuevo seguidor',
  '{sender} começou a te seguir 👋': '{sender} empezó a seguirte 👋',
  'Interesse em Empréstimo': 'Solicitud de préstamo',
  '{sender} tem interesse em "{book}"': '{sender} está interesado en "{book}"',
  '{sender} tem interesse em um dos seus livros 📚': '{sender} está interesado en uno de tus libros 📚',
  'Empréstimo aprovado': 'Préstamo aprobado',
  '{sender} aprovou o empréstimo de {book}': '{sender} aprobó el préstamo de {book}',
  'Lembrete de devolução': 'Recordatorio de devolución',
  'Hora de devolver {book} ⏰': 'Es hora de devolver {book} ⏰',
  'Novo convite de desafio': 'Nueva invitación a un desafío',
  '{sender} convidou você para participar de {challenge}': '{sender} te invitó a participar en {challenge}',
  'Convite aceito': 'Invitación aceptada',
  '{sender} aceitou participar de {challenge}': '{sender} aceptó participar en {challenge}',
  'Convite recusado': 'Invitación rechazada',
  '{sender} recusou participar de {challenge}': '{sender} rechazó participar en {challenge}',
  '📖 Novidade em {challenge}': '📖 Novedades en {challenge}',
  '{sender} fez uma nova publicação em {challenge}': '{sender} publicó en {challenge}',
  '👥 Novidade em {community}': '👥 Novedades en {community}',
  '{sender} fez uma nova publicação em {community}': '{sender} publicó en {community}',
  '👥 Convite para comunidade': '👥 Invitación a una comunidad',
  '{sender} convidou você para participar de {community}': '{sender} te invitó a unirte a {community}',
  '👥 Novo membro': '👥 Nuevo miembro',
  '{sender} entrou na comunidade {community}': '{sender} se unió a la comunidad {community}',
  '👥 Solicitação de entrada': '👥 Solicitud de ingreso',
  '{sender} solicitou entrar em {community}': '{sender} pidió unirse a {community}',
  '✅ Solicitação aprovada': '✅ Solicitud aprobada',
  'Sua entrada em {community} foi aprovada!': '¡Tu ingreso a {community} fue aprobado!',
  'Solicitação recusada': 'Solicitud rechazada',
  'Sua entrada em {community} não foi aprovada.': 'Tu ingreso a {community} no fue aprobado.',
  'Você é moderador! 🎉': '¡Eres moderador! 🎉',
  '{sender} te promoveu a moderador de {community}': '{sender} te nombró moderador de {community}',
  'Moderação removida': 'Moderación retirada',
  'Você não é mais moderador de {community}': 'Ya no eres moderador de {community}',
  'Removido da comunidade': 'Eliminado de la comunidad',
  'Você foi removido de {community}': 'Fuiste eliminado de {community}',
  '💬 Novo comentário': '💬 Nuevo comentario',
  '{sender} comentou no seu post em {community}': '{sender} comentó tu publicación en {community}',
  '🎉 Seu convite deu certo': '🎉 Tu invitación funcionó',
  '{sender} entrou no MyLibrary com o seu convite!': '¡{sender} se unió a MyLibrary con tu invitación!',
  'Você tem uma nova notificação': 'Tienes una nueva notificación',
  // engajamento
  '🔥 {days} dias seguidos!': '🔥 ¡{days} días seguidos!',
  '{hi}sua sequência de leitura acaba hoje. Leia algumas páginas e registre no app para manter.':
    '{hi}tu racha de lectura termina hoy. Lee algunas páginas y regístralas en la app para mantenerla.',
  '{hi}você parou na página {page}. Que tal mais 10 páginas hoje?':
    '{hi}te quedaste en la página {page}. ¿Qué tal 10 páginas más hoy?',
  '{hi}que tal começar hoje? 10 páginas já contam para sua sequência.':
    '{hi}¿qué tal empezar hoy? 10 páginas ya cuentan para tu racha.',
  'Separamos livros de {genre} para você': 'Elegimos libros de {genre} para ti',
  'Sua estante está esperando 📚': 'Tu estante te espera 📚',
  'Toque em uma indicação e em "Quero ler": leva 5 segundos para colocar o primeiro livro na estante.':
    'Toca una sugerencia y luego "Quiero leer": tardas 5 segundos en poner tu primer libro en la estantería.',
  'Sua semana: {pages} páginas 📈': 'Tu semana: {pages} páginas 📈',
  '{hi}veja seu progresso, seus selos e o ranking entre amigos.':
    '{hi}mira tu progreso, tus insignias y el ranking entre amigos.',
  'Ganhe {xp} XP por amigo 🎁': 'Gana {xp} XP por amigo 🎁',
  'Convide quem gosta de ler: vocês passam a se seguir e os dois ganham XP.':
    'Invita a quien le guste leer: se seguirán mutuamente y ambos ganarán XP.',
};

const DICTS: Record<PushLang, Dict> = { 'pt-BR': {}, 'en-US': EN, 'es-ES': ES };

/** Traduz `pt` para `lang` e substitui {placeholders} por `vars`. */
export function pushT(
  lang: string | null | undefined,
  pt: string,
  vars: Record<string, string | number> = {},
): string {
  const dict = DICTS[normalizePushLang(lang)];
  const tpl = dict[pt] ?? pt;
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
