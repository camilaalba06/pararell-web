// Todo el texto del juego (español de Colombia). Fuente: PARARELL_Level1_Guion.docx
window.ES = {
  ui: {
    title: "PARARELL",
    subtitle: "Nivel 1: Lucía",
    tagline: "Un día en la vida de una estudiante autista. Dura unos 15 minutos.",
    warning: "Este juego usa luz, color y sonido intensos. Puedes reducir los efectos en Opciones.",
    start: "Empezar", options: "Opciones", back: "Volver",
    reduce: "Reducir luces y parpadeo", music: "Volumen de la música", sfx: "Volumen de efectos", subs: "Subtítulos de sonidos",
    controls: "Moverse: A / D o flechas  ·  Interactuar: E  ·  Audífonos: H  ·  Pausa: Esc",
    on: "Sí", off: "No",
    pause: "Pausa", resume: "Continuar", toMenu: "Salir al menú",
    confirmQuit: "¿Salir al menú? Perderás el avance del día.", quit: "Salir", keep: "Seguir jugando",
    empathy: "Empatía", lucia: "Estado de Lucía",
    bars: { sensorial: "Sensorial", cognitiva: "Cognitiva", emocional: "Emocional", comunicativa: "Comunicativa", social: "Social" },
    headphones: "Audífonos puestos", pressH: "H · Ponerte los audífonos", closeEyes: "E · Cerrar los ojos",
    interact: "E", leave: "E · Salir",
    inhale: "Inhala…", exhale: "Exhala…", breathHint: "Mantén ESPACIO al inhalar · suelta al exhalar",
    breathGood: "Tu respiración marca el ritmo.", breathRetry: "Otra vez. Sin prisa.",
    silencio: "Q · Silencio", armonia: "E · Armonía",
    silencioTip: "Aquieta una zona de ruido unos segundos.", armoniaTip: "Fija una zona ya silenciada para que no vuelva.",
    controlsTitle: "Controles",
    controlsList: [
      ["Moverse", "A / D o flechas"],
      ["Correr", "Mantener Shift"],
      ["Interactuar", "E"],
      ["Audífonos", "H"],
      ["Pausa", "Esc"],
      ["Avanzar el texto", "E, Enter, Espacio o clic"],
      ["Elegir una opción", "1 / 2 / 3, flechas y E, o clic"],
      ["Respirar (cafetería)", "Mantener Espacio"],
      ["Silencio / Armonía (adentro)", "Q / E"]
    ],
    loading: "Cargando…", optionsHint: "← → cambiar  ·  ↑ ↓ elegir  ·  E aceptar  ·  Esc volver"
  },
  names: {
    lucia: "Lucía", luciaInner: "Lucía (interior)", valeria: "Valeria", mateo: "Mateo", julian: "Julián",
    prof: "Profesor Ríos", curiosa: "Compañera", taza: "Compañera de mesa", note: "Nota",
    student1: "Estudiante 1", student2: "Estudiante 2", student3: "Estudiante 3"
  },
  captions: {
    sfx: { buzz: "[vibra el teléfono]", headOn: "[audífonos puestos]", headOff: "[audífonos fuera]", whoosh: "[silencio]", chord: "[armonía]",
      breathIn: "[inhala]", breathOut: "[exhala]", swell: "[cierra los ojos]", paper: "[papel]", hum: "[zumbido de la luz]", door: "[puerta]" },
    music: { hall: "[murmullo del pasillo]", board: "[música]", workshop: "[voces del taller]", afternoon: "[voces que se superponen]",
      noise: "[voces que no se entienden]", resolve: "[la música se resuelve]" }
  },
  // Short messages when E is pressed on an exit that is not open yet (written by Claude; review)
  locked: {
    w1Exit: "Todavía no. Primero, el trabajo con el grupo.",
    cafeExit: "Todavía no. Primero, un momento para mí."
  },
  cards: { morning: "Mañana", noon: "Mediodía", afternoon: "Tarde", inner: "" },
  room: {
    labels: { headphones: "Auriculares", desk: "Escritorio y afiche", piano: "Piano", window: "Ventana", phone: "Teléfono", door: "Puerta" },
    headphones: "Los llevo casi siempre. No es mala educación: es lo que me permite estar en un lugar sin que el lugar me tape.",
    desk: "Estoy practicando letras. Cada curva tiene una razón y alguien la puede explicar. Con las personas casi nunca.",
    piano: "Cuando toco no tengo que traducir nada. Lo que siento sale igual que lo pienso.",
    window: "La luz de la mañana todavía es suave. Más tarde va a cambiar. Siempre cambia.",
    phoneChat: [
      ["Valeria", "chicos ¿alguien ya empezó lo de ayer???"],
      ["Mateo", "Hoy entregamos. Quedamos como siempre."],
      ["Valeria", "¡¡HOY HOY!! a las 4"]
    ],
    phone: "Veintitrés mensajes. Ninguno dice qué hay que hacer.",
    door: "Hoy hay taller. Quince personas en un salón. Tengo energía para eso, si nada se complica."
  },
  hall: {
    labels: { music: "Tablón de música", design: "Pared de diseño", flyers: "Tablón de volantes", door: "Taller" },
    chatter: ["…y entonces me dijo que no, o sea, que nunca, y yo—", "—¿te acuerdas de lo del viernes? Pues igual—", "¡Jajaja, no! ¿Cómo así que—"],
    waitLine: "¡Uy, perdona! No te vimos. Pasa, pasa.",
    waitThink: "Esperar parece no hacer nada. A veces es la forma de no hacer ruido yo también.",
    passLine: "¡Perdón, perdón!",
    passThink: "Entre voces que no me hablan también cuesta.",
    blockChoice: ["Esperar", "Pasar entre ellos"],
    light: "Una franja de luz directa en el suelo. No hay otro camino.",
    lightChoice: ["Cruzar rápido", "Cruzar despacio"],
    lightFast: "Rápido. Cierro los ojos medio segundo.",
    lightSlow: "Despacio. Cada paso es más luz de la que quiero.",
    noteSpeaker: "Nota", note: "“Tu afiche me hizo parar. Gracias.”", noteThink: "No tiene nombre. La guardo igual.",
    flyers: "Treinta cosas pidiendo atención a la vez. Mi cabeza las lee todas.",
    door: "Taller."
  },
  w1: {
    prof: "Buenos días. Trabajen en sus grupos. En la tarde reviso avances.",
    aChoice: ["Unirse al grupo", "Preguntarle a alguien qué le tocó", "Esperar y observar"],
    aJoin: ["—…y yo les dije, o sea, ¿cómo así?, y el profe… ay, hola, Lucía, ¿cierto?,", "y entonces dice que es hoy, hoy hoy, ¿ya viste el grupo? Julián, ¿tú ya…?", "Ay, es que no dormí nada, ¿ustedes qué hicieron ayer?"],
    aJoinInner: "Necesito una sola cosa: saber qué parte nos tocó. Pregúntalo. Ahora.",
    aJoinOuter: "…Hola.",
    aJoinAfter: "—y entonces el cargador, ¡Julián, el cargador!—",
    aAsk: "Disculpa, ¿sabes qué parte nos tocó?",
    aAnswer: "Sí. Nos tocó el afiche del festival y su paleta de colores. Se entrega hoy a las cuatro.",
    aThanks: "Gracias.", aWelcome: "De nada.",
    aWatch: "Escucho cuatro conversaciones a la vez. Ninguna dice qué hay que hacer.",
    bLine: "Bueno, equipo, sigan con lo de ayer, ya saben cómo va.",
    bChoice: ["Preguntar directamente", "Revisar el tablero", "Asentir y seguir al grupo"],
    bAsk: "¿Qué parte de lo de ayer?",
    bAnswer: "Pues… lo de ayer. Lo que quedamos. Lo normal.",
    bAskThink: "Repitió la misma frase con otras palabras.",
    boardTitle: "Guía del afiche del festival",
    board: "1. Boceto en papel (30 min).  2. Paleta de máximo cinco colores.  3. Una tipografía para el título y otra para el texto.  4. Entrega digital hoy a las 4:00 p. m.",
    boardThink: "Ahí estaba. Escrito, completo, para quien lo mirara.",
    nodInner: "No sé qué es “lo de ayer”. Pregunta. Pregunta ahora.",
    nodOuter: "Sí, claro.",
    nodLater: "Eh… Lucía, ¿esa paleta es la que habíamos dicho?",
    nodThink: "Todos miran la pantalla. Yo miro la mesa.",
    c1: "Oye, ¿todo bi—", c2: "¡Juli! ¿Trajiste el cargador?", c3: "¡Sí, voy!", cThink: "Casi.",
    dThink: "Una sola tipografía, mucho aire y el azul como único acento. Dilo. Ahora.",
    d1: "¡Ay, ya sé! Hagámoslo súper limpio, con mucho aire y un solo color fuerte.",
    d2: "¡Valeria, eso es buenísimo!", d3: "¿Verdad? ¡Lo acabo de pensar!", dThink2: "Eso era mío.",
    exit: "Salida", exitThink: "Mediodía."
  },
  cafe: {
    hello: "Hola.",
    think1: "Aquí nadie me pide nada. Se nota.",
    think2: "Treinta minutos alcanzan para volver."
  },
  w2: {
    noise: ["…entrega a las cuatro…", "—¿ya subiste el archivo?", "¡Mateo, el logo!", "no, no, ese no era", "¿quién tiene el cable?", "ya casi, ya casi", "¿lo de ayer?", "o sea, hoy hoy", "sigan con lo de ayer", "perdón, perdón", "¿me pasas el marcador?", "bueno, equipo…", "¿sí o qué?"],
    profAsk: "Lucía, ¿cómo vas con el proyecto? ¿Ya tienen la paleta?",
    profInner: "Estoy llena de ruido y no sé cómo decirlo. Quiero salir.",
    profOuter: "Voy bien. Casi listo.",
    profBye: "Perfecto. Sigan así.",
    breakThink: "Ya está. Tengo que salir un momento. Adentro."
  },
  noise: {
    enter: "Aquí el ruido es mío. Y las reglas también.",
    tip: "Si solo lo callo, vuelve. Tengo que dejarlo en su sitio.",
    open: "Oye, ¿todo bi—",
    openThink: "Esa se queda así. Está bien.",
    done: "No se fue. Se acomodó."
  },
  ret: { valeria: "—o sea, hoy hoy, ¿ya viste el grupo?", think: "Adentro pasó una hora. Afuera, un segundo." },
  sum: {
    title: "El día de Lucía",
    bars: {
      sensorial: ["El ruido y la luz estuvieron ahí, pero hubo lugares donde bajarlos.", "Ruido, luz y movimiento se acumularon. Los audífonos y la cafetería ayudaron.", "Casi nada bajó el ruido ni la luz. Lucía cargó con eso sola."],
      cognitiva: ["Las instrucciones eran claras, o había dónde buscarlas.", "Algunas instrucciones daban por hecho lo que nadie había dicho.", "“Lo de ayer”, “ya saben cómo va”. Mucho se dio por entendido."],
      emocional: ["Lucía se sintió vista en algunos momentos.", "Hubo momentos en que casi la ven.", "Casi la vieron varias veces. Ninguna llegó a tiempo."],
      comunicativa: ["Alguien le habló claro cuando lo necesitó.", "Entre tantas voces, entender qué se esperaba de ella costó.", "Las voces no dejaron espacio. Ella tenía algo que decir y no encontró cómo."],
      social: ["Estar con otros tuvo momentos tranquilos, sin exigirle más.", "Estar con otros le costó, y aun así lo intentó.", "Estar con otros todo el día pasó factura. Nadie lo notó."]
    },
    noticed: "Lo que notaste",
    clues: "Leíste {n} de 6 pistas de su cuarto.",
    misses: "Viste las 3 veces en que casi la vieron.",
    worked: "Encontraste {x} de 3 respuestas del entorno que sí funcionaron.",
    close1: "Ninguna de estas barras subió por culpa de Lucía. Subieron por cómo respondió el entorno.",
    close2: "Piensa en el último taller al que fuiste. ¿Qué viste? ¿Qué pasaste por alto?",
    again: "Volver al inicio"
  }
};
