const publicado = '2026-11-28T09:00:00.000Z';
const creado = '2026-11-28T08:00:00.000Z';
const licencia = { license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };

function clip(file, creator, width, height, durationSeconds) {
  return {
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + file,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:' + file,
    mime: 'video/webm',
    creator,
    width,
    height,
    durationSeconds,
    ...licencia,
  };
}

const horizontal = clip('Differential_(mechanical_device).webm', 'Raquel García Martínez', 960, 540, 45.79);
const vertical = clip('Painting_process.webm', 'Alvin Ategyeka', 721, 1184, 21.84);

export const demo = {
  accounts: [
    { id: 'admin-demo', loginAlias: 'admin', email: 'admin@480academy.example', name: 'Admin Demo', role: 'admin' },
    { id: 'docente-demo', loginAlias: 'docente', email: 'docente@480academy.example', name: 'Carmen Demo', role: 'teacher' },
    { id: 'docente-dos', email: 'docente-dos@480academy.example', name: 'Mario Demo', role: 'teacher' },
    { id: 'alumna-demo', email: 'alumna@480academy.example', name: 'Lucía Demo', role: 'student' },
  ],
  courses: [
    {
      id: 'bienvenida', kind: 'welcome', title: 'Bienvenida a 480Academy',
      summary: 'Conoce el espacio y saluda en el foro general.',
      body: 'En Mis cursos puedes abrir tus contenidos y retomar un vídeo donde lo dejaste. El foro general está abierto a todas las cuentas del piloto.',
      mode: 'fixed', createdAt: creado, publishedAt: publicado,
    },
    {
      id: 'mecanica', kind: 'flat', title: 'Mecánica en movimiento',
      summary: 'Observa cómo un mecanismo reparte el movimiento.',
      body: 'Revisa el movimiento del diferencial y la función de sus componentes.',
      mode: 'fixed', createdAt: creado, publishedAt: publicado,
    },
    {
      id: 'pintura', kind: 'thematic', title: 'Cómo observar un proceso',
      summary: 'Practica la observación a través del movimiento y la pintura.',
      body: 'Abre un tema y distingue las etapas del proceso.',
      mode: 'adaptive', createdAt: creado, publishedAt: publicado,
    },
    {
      id: 'borrador', kind: 'flat', title: 'Proyectos del taller',
      summary: 'Material en preparación.',
      body: 'Borrador de la siguiente sesión del taller.',
      mode: 'fixed', createdAt: creado, publishedAt: null,
    },
  ],
  topics: [
    { id: 'tecnica', courseId: 'pintura', title: 'Observar la técnica', position: 1, mode: 'fixed' },
    { id: 'comparar', courseId: 'pintura', title: 'Comparar movimientos', position: 2, mode: 'adaptive' },
  ],
  videos: [
    { id: 'diferencial', courseId: 'mecanica', topicId: null, title: 'La caja diferencial', position: 1, ...horizontal },
    { id: 'movimiento', courseId: 'mecanica', topicId: null, title: 'Segunda observación del movimiento', position: 2, ...horizontal },
    { id: 'pinceladas', courseId: 'pintura', topicId: 'tecnica', title: 'Observar un proceso de pintura', position: 1, ...vertical },
    { id: 'formas', courseId: 'pintura', topicId: 'tecnica', title: 'Identificar etapas de la pintura', position: 2, ...vertical },
    { id: 'comparacion', courseId: 'pintura', topicId: 'comparar', title: 'Comparar movimiento y proceso', position: 1, ...horizontal },
  ],
  readGrants: [
    { userId: 'alumna-demo', courseId: 'pintura', grantedAt: publicado },
  ],
  teachingAssignments: [
    { userId: 'admin-demo', courseId: 'bienvenida' },
    { userId: 'docente-demo', courseId: 'mecanica' },
    { userId: 'docente-demo', courseId: 'pintura' },
    { userId: 'docente-dos', courseId: 'pintura' },
    { userId: 'docente-dos', courseId: 'borrador' },
  ],
  forumPosts: [
    {
      id: 'saludo-demo', courseId: 'bienvenida', userId: 'admin-demo',
      title: 'Presentaciones', body: 'Comparte qué te gustaría aprender en el piloto.',
      createdAt: publicado,
    },
  ],
  questions: [
    {
      id: 'diferencial-pregunta', videoId: 'diferencial', atSeconds: 8,
      prompt: '¿Qué estás observando en este clip?',
      options: [{ id: 'a', text: 'Un mecanismo diferencial' }, { id: 'b', text: 'Un proceso de pintura' }],
      correctOptionId: 'a', feedback: 'El clip muestra el movimiento del mecanismo diferencial.',
    },
    {
      id: 'pinceladas-pregunta', videoId: 'pinceladas', atSeconds: 5,
      prompt: '¿Qué proceso muestra el vídeo?',
      options: [{ id: 'a', text: 'El montaje de un motor' }, { id: 'b', text: 'Una técnica de pintura' }],
      correctOptionId: 'b', feedback: 'El clip permite observar el proceso de pintura.',
    },
  ],
};
