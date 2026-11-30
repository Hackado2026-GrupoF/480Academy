// Courses C01–C05 from docs/bitacora/480Academy-anexo-videos-demostrativos.md.
const commons = 'https://commons.wikimedia.org/wiki/';
const archive = 'https://archive.org/';
const cc = 'https://creativecommons.org/';
const licenses = {
  'CC BY-SA 3.0': cc + 'licenses/by-sa/3.0/',
  'CC BY-SA 4.0': cc + 'licenses/by-sa/4.0/',
  'CC BY 3.0': cc + 'licenses/by/3.0/',
};

const lighterSources = {
  'c03-v01': 'https://upload.wikimedia.org/wikipedia/commons/transcoded/f/fd/Art_Dice.webm/Art_Dice.webm.480p.vp9.webm',
  'c03-v02': 'https://upload.wikimedia.org/wikipedia/commons/transcoded/4/4d/3_colour_drawing.webm/3_colour_drawing.webm.480p.vp9.webm',
};

function webm(id, title, file, creator, license, durationSeconds, [width, height], cue, question) {
  return {
    id, title, src: lighterSources[id] ?? commons + 'Special:FilePath/' + file, sourceUrl: commons + 'File:' + file,
    mime: 'video/webm', creator, license, licenseUrl: licenses[license], durationSeconds, width, height, cue, question,
  };
}

function historicalFilm(id, title, item, file, durationSeconds, question) {
  return {
    id, title, src: archive + 'download/' + item + '/' + file, sourceUrl: archive + 'details/' + item,
    mime: 'video/mp4', creator: 'Encyclopaedia Britannica Films',
    license: 'Dominio público según la ficha', licenseUrl: cc + 'publicdomain/mark/1.0/',
    durationSeconds, width: 320, height: 240, cue: 20, question,
  };
}

function question(prompt, options, correct, difficulty, feedback) {
  return { prompt, options, correct, difficulty, feedback };
}

export const pilotCourses = [
  {
    id: 'fundamentos-desarrollo-web',
    title: 'Fundamentos de desarrollo web',
    summary: 'Explora la estructura de una página, los formularios interactivos y las peticiones HTTP.',
    body: 'Material demostrativo de Web Science en inglés. Practica conceptos de HTML, JavaScript y comunicación HTTP con Java.',
    kind: 'flat',
    videos: [
      webm('c01-v01', 'Introducción a HTML', 'Basic_Introduction_to_HTML.webm',
        'Renepick', 'CC BY-SA 3.0', 902.479, [1920, 1080], 20,
        question('¿Para qué sirve HTML en una página web?', ['Para estructurar su contenido', 'Para enviar correo', 'Para comprimir imágenes'], 1, 1,
          'HTML describe la estructura y el significado del contenido.')),
      webm('c01-v02', 'JavaScript y formularios web', 'Using_Client_side_Java_script_to_support_Users_filling_out_a_web_form.webm',
        'Rob-nowman', 'CC BY-SA 3.0', 389.443, [1920, 1080], 20,
        question('¿Qué puede hacer JavaScript en el navegador al rellenar un formulario?',
          ['Cambiar la dirección IP', 'Avisar si falta un campo obligatorio', 'Sustituir cualquier comprobación del servidor'], 2, 2,
          'JavaScript puede dar feedback inmediato. El servidor debe validar los datos que recibe.')),
      webm('c01-v03', 'Programar un cliente HTTP en Java', 'Programming_a_simple_http_client.webm',
        'Renepick', 'CC BY-SA 3.0', 457.313, [1920, 1080], 20,
        question('¿Qué hace un cliente HTTP para pedir una página?',
          ['Edita el HTML del servidor', 'Inicia una videollamada', 'Envía una petición al servidor'], 3, 3,
          'El cliente solicita un recurso y el servidor devuelve una respuesta.')),
    ],
    assessment: question('¿Qué elemento HTML identifica un párrafo?', ['<p>', '<img>', '<form>'], 1, 1,
      'El elemento <p> representa un párrafo.'),
  },
  {
    id: 'mecanismos-y-transmisiones',
    title: 'Introducción a los mecanismos y transmisiones',
    summary: 'Tres animaciones sobre oscilación, engranajes y reparto del movimiento.',
    body: 'Observa los componentes en movimiento y compara cómo cada mecanismo transmite o transforma la rotación.',
    kind: 'flat',
    certificateRule: 'videos',
    videos: [
      webm('c02-v01', 'De rotación a oscilación', 'Multiple_oscillation_mechanism.webm',
        'anandmi.com', 'CC BY-SA 3.0', 53.333, [1212, 712], 10,
        question('¿Qué distingue un movimiento oscilante?', ['Avanza siempre en línea recta', 'Va y viene alrededor de una posición', 'Permanece inmóvil'], 2, 1,
          'Una oscilación repite un desplazamiento de ida y vuelta.')),
      webm('c02-v02', 'Funcionamiento de un engranaje cicloidal', 'Cycloidal_Gear_Animation_WEBM.webm',
        'marble (Plushvoxel)', 'CC BY-SA 4.0', 12, [945, 691], 4,
        question('¿Qué transmiten entre sí los dientes de dos engranajes acoplados?',
          ['Calor eléctrico', 'Agua a presión', 'Movimiento y fuerza'], 3, 2,
          'El contacto de los dientes transmite el movimiento y la fuerza.')),
      webm('c02-v03', 'La caja diferencial', 'Differential_(mechanical_device).webm',
        'Raquel García Martínez', 'CC BY-SA 4.0', 45.791, [960, 540], 8,
        question('¿Qué permite un diferencial al tomar una curva?',
          ['Que las ruedas motrices giren a velocidades distintas', 'Que cada rueda se detenga', 'Que desaparezca el eje de transmisión'], 1, 2,
          'Las ruedas recorren distancias distintas en una curva. El diferencial permite esa diferencia.')),
    ],
    assessment: question('¿Cómo se llama el movimiento de una pieza que gira alrededor de un eje?',
      ['Traslación', 'Rotación', 'Reposo'], 2, 1, 'Ese movimiento es una rotación.'),
  },
  {
    id: 'taller-creativo-dibujo-y-pintura',
    title: 'Taller creativo: dibujo y pintura',
    summary: 'Pon a prueba ideas de dibujo y color y observa procesos pictóricos individuales y colectivos.',
    body: 'Prueba una consigna breve de dibujo. Después, identifica decisiones sobre materiales, color y composición en los procesos de otros artistas.',
    kind: 'thematic',
    mode: 'adaptive',
    topics: [
      {
        id: 'c03-exploracion', title: 'Exploración gráfica y color',
        videos: [
          webm('c03-v01', 'Dados creativos para generar ideas', 'Art_Dice.webm',
            'Barry neeson', 'CC BY-SA 4.0', 108.433, [854, 480], 12,
            question('¿Para qué puede servir tirar un dado antes de dibujar?',
              ['Para copiar el dibujo de otra persona', 'Para medir el papel', 'Para elegir una consigna al azar'], 3, 1,
              'Una consigna al azar ayuda a empezar y probar combinaciones inesperadas.')),
          webm('c03-v02', 'Dibujo con tres colores', '3_colour_drawing.webm',
            'Barry neeson', 'CC BY-SA 4.0', 233.789, [854, 480], 15,
            question('¿Qué puedes variar para crear contraste con solo tres colores?',
              ['La proporción y la posición de los colores', 'El número de páginas del cuaderno', 'La marca del lápiz'], 1, 2,
              'La distribución de los colores cambia qué zonas atraen la mirada.')),
        ],
      },
      {
        id: 'c03-procesos', title: 'Procesos pictóricos',
        videos: [
          webm('c03-v03', 'Observar un proceso de pintura', 'Painting_process.webm',
            'Alvin Ategyeka', 'CC BY-SA 4.0', 21.84, [721, 1184], 7,
            question('¿Qué detalle te ayuda a seguir un proceso de pintura?',
              ['El nombre del reproductor', 'El orden en que se añaden las pinceladas', 'El número de veces que abres la página'], 2, 1,
              'El orden de las pinceladas muestra cómo la imagen cambia de una etapa a otra.')),
          webm('c03-v04', 'Creación colectiva: Bach 330 Dawn', 'Bach_330_Dawn_1.webm',
            'SZERVÁC Attila', 'CC BY-SA 4.0', 882.443, [1280, 720], 20,
            question('¿Qué facilita coordinar una obra entre varias personas?',
              ['Usar todas la misma mano', 'Evitar hablar sobre el proyecto', 'Acordar una idea común y repartir tareas'], 3, 2,
              'Una idea común orienta las decisiones de todo el grupo.')),
        ],
      },
    ],
    assessment: question('¿Qué es una paleta de colores?', ['La selección de colores de una obra', 'El marco del cuadro', 'La firma del artista'], 1, 1,
      'La paleta reúne los colores empleados en la obra.'),
  },
  {
    id: 'ingles-y-diversidad-linguistica',
    title: 'Inglés y diversidad lingüística',
    summary: 'Practica el alfabeto inglés y escucha muestras de habla en varias lenguas.',
    body: 'Escucha el alfabeto y las grabaciones de Wikitongues. Observa diferencias de sonido y el paso de una lengua a otra.',
    kind: 'flat',
    videos: [
      webm('c04-v01', 'Pronunciar el alfabeto inglés', 'The_English_Alphabet_Alphabet_(ABC)_Pronunciation-BPIfoEMnJVM.webm',
        'SPEAK ENGLISH with Jackendy', 'CC BY 3.0', 136.841, [1280, 720], 15,
        question('¿Qué letra inglesa se nombra aproximadamente «bi»?', ['D', 'B', 'P'], 2, 1,
          'En inglés, B se nombra con el sonido /biː/.')),
      webm('c04-v02', 'Escuchar inglés, español y griego', 'WIKITONGUES-_John_speaking_English%2C_Spanish%2C_and_Greek.webm',
        'Wikitongues, John Kazaklis', 'CC BY-SA 4.0', 133.361, [854, 480], 20,
        question('¿Qué combinación de lenguas presenta esta grabación?',
          ['Francés, inglés y alemán', 'Español, italiano y portugués', 'Inglés, español y griego'], 3, 2,
          'John Kazaklis ofrece muestras de inglés, español y griego.')),
      webm('c04-v03', 'Inglés y patois jamaicano', 'WIKITONGUES-_Omar_Speaking_English_and_Jamaican_Patois.webm',
        'Wikitongues', 'CC BY 3.0', 236.057, [1920, 1080], 20,
        question('¿Cómo se describe el patois jamaicano?',
          ['Como una lengua criolla con gramática propia', 'Como un alfabeto distinto', 'Como una forma de escribir griego'], 1, 3,
          'El patois jamaicano es una lengua criolla con rasgos propios.')),
    ],
    assessment: question('¿Cuántas letras tiene el alfabeto inglés?', ['24', '26', '30'], 2, 1, 'El alfabeto inglés tiene 26 letras.'),
  },
  {
    id: 'economia-instituciones-y-sociedad',
    title: 'Economía, instituciones y sociedad',
    summary: 'Entrevistas breves sobre datos y desigualdad, con dos películas históricas sobre instituciones.',
    body: 'Contrasta entrevistas de CORE Econ con dos películas de los años cuarenta. Las películas son fuentes históricas para la demostración con adultos.',
    kind: 'thematic',
    topics: [
      {
        id: 'c05-datos', title: 'Datos, educación y desigualdad',
        videos: [
          webm('c05-v01', 'Por qué la economía necesita datos', 'Piketty_and_Heckman-_Why_economics_needs_data.webm',
            'CORE team', 'CC BY 3.0', 132.132, [1280, 720], 15,
            question('¿Para qué sirven los datos al estudiar economía?',
              ['Para eliminar toda incertidumbre', 'Para contrastar hipótesis con evidencia', 'Para decidir de antemano la respuesta'], 2, 1,
              'Los datos permiten comparar una hipótesis con observaciones.')),
          webm('c05-v02', 'Desigualdad y educación infantil', 'James_Heckman-_The_economics_of_inequality_and_childhood_education.webm',
            'CORE team', 'CC BY 3.0', 296.494, [1280, 720], 18,
            question('¿Qué oportunidad estudia la economía de la educación infantil?',
              ['El efecto del apoyo temprano en el desarrollo', 'El precio de los metales', 'La velocidad de las redes'], 1, 2,
              'La educación infantil permite estudiar los efectos del apoyo durante los primeros años.')),
        ],
      },
      {
        id: 'c05-instituciones', title: 'Participación e instituciones políticas',
        videos: [
          webm('c05-v03', 'Representación de las mujeres en India', 'Esther_Duflo-_Representation_for_women_in_India.webm',
            'CORE team', 'CC BY 3.0', 267.381, [1920, 1080], 18,
            question('¿Qué mide la representación política de un grupo en un consejo?',
              ['La extensión del territorio', 'El precio de las viviendas', 'La presencia del grupo entre quienes toman decisiones'], 3, 2,
              'La representación describe quién participa en las instituciones de decisión.')),
          historicalFilm('c05-v04', 'Democracy (1945)', 'democracy_1945', 'democracy_1945_512kb.mp4', 618.78,
            question('¿Qué práctica amplía la participación ciudadana?',
              ['Excluir a parte de la población', 'Facilitar que la ciudadanía vote', 'Impedir el debate público'], 2, 2,
              'El acceso al voto permite que más personas participen en las decisiones colectivas.')),
          historicalFilm('c05-v05', 'Despotism (1946)', 'Despotis1946', 'Despotis1946_edit.mp4', 596.52,
            question('¿Qué rasgo señala la película como propio del despotismo?',
              ['Concentrar el poder en pocas manos', 'Repartir el poder con controles', 'Garantizar la libre participación'], 1, 3,
              'La película utiliza la concentración del poder como uno de sus criterios.')),
        ],
      },
    ],
    assessment: question('¿Qué permite comparar un indicador medido del mismo modo en dos años?',
      ['La biografía de quien lo calculó', 'La certeza absoluta de su causa', 'El cambio del indicador entre ambos años'], 3, 1,
      'Una medición comparable permite describir el cambio. Para atribuir causas hacen falta más pruebas.'),
  },
];
