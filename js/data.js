/**
 * Datos estructurados del Tótem ETSIIT (en español e inglés)
 * Complementa los JSON reales de la Práctica 1: docentes.json y grafo_etsiit_completo.json.
 */

export const FLOORS = [
  {
    id: "ALL",
    graphFloor: null,
    label: { es: "Completa", en: "Full 3D" },
    caption: { es: "ETSIIT · Edificio Completo", en: "ETSIIT · Full Building" },
    img: "assets/modelo3d/transparencias/Etsii.jpg",
    yRatio: 0.5,
  },
  {
    id: "P-1",
    graphFloor: "P-1",
    label: { es: "Sótano", en: "Basement" },
    caption: { es: "Planta Semisótano (Comedor, Cafetería, Salón de Actos)", en: "Basement (Dining Hall, Cafeteria, Auditorium)" },
    img: "assets/modelo3d/transparencias/SotanoSola.jpg",
    yRatio: 0.08,
  },
  {
    id: "P0",
    graphFloor: "P0",
    label: { es: "P. Baja", en: "Ground" },
    caption: { es: "Planta Baja (Conserjería, Secretaría, Biblioteca, Aulas)", en: "Ground Floor (Reception, Secretary, Library, Rooms)" },
    img: "assets/modelo3d/transparencias/BajaSola.jpg",
    yRatio: 0.22,
  },
  {
    id: "P1",
    graphFloor: "P1",
    label: { es: "Planta 1", en: "Floor 1" },
    caption: { es: "Planta 1 (Aulas, Laboratorios y Despachos)", en: "Floor 1 (Classrooms, Labs & Offices)" },
    img: "assets/modelo3d/transparencias/PrimeraSola.jpg",
    yRatio: 0.38,
  },
  {
    id: "P2",
    graphFloor: "P2",
    label: { es: "Planta 2", en: "Floor 2" },
    caption: { es: "Planta 2 (Laboratorios 2.x y Departamentos)", en: "Floor 2 (Labs 2.x & Departments)" },
    img: "assets/modelo3d/transparencias/SegundaSola.jpg",
    yRatio: 0.54,
  },
  {
    id: "P3",
    graphFloor: "P3",
    label: { es: "Planta 3", en: "Floor 3" },
    caption: { es: "Planta 3 (Aulas, Laboratorios 3.x y Despachos)", en: "Floor 3 (Classrooms, Labs 3.x & Offices)" },
    img: "assets/modelo3d/transparencias/TerceraSola.jpg",
    yRatio: 0.7,
  },
  {
    id: "P4",
    graphFloor: "P4",
    label: { es: "Planta 4", en: "Floor 4" },
    caption: { es: "Planta 4 (Despachos y Seminarios)", en: "Floor 4 (Offices & Seminars)" },
    img: "assets/modelo3d/transparencias/CuartaSola.jpg",
    yRatio: 0.85,
  },
  {
    id: "P5",
    graphFloor: "P5",
    label: { es: "Planta 5", en: "Floor 5" },
    caption: { es: "Planta 5 (Investigación y Salas)", en: "Floor 5 (Research & Rooms)" },
    img: "assets/modelo3d/transparencias/QuintaSola.jpg",
    yRatio: 0.96,
  },
];

export const WEEKLY_MENUS = [
  {
    short: { es: "LUN", en: "MON" },
    day: { es: "Lunes", en: "Monday" },
    traditional: {
      first: { es: "Lentejas estofadas con verduras", en: "Stewed lentils with vegetables" },
      second: { es: "Pollo asado al limón con patatas", en: "Lemon roast chicken with potatoes" },
      dessert: { es: "Manzana o yogur natural", en: "Apple or natural yogurt" },
    },
    vegetarian: {
      first: { es: "Crema de calabacín y puerro", en: "Zucchini & leek cream soup" },
      second: { es: "Hamburguesa de garbanzos con arroz", en: "Chickpea burger with rice" },
      dessert: { es: "Fruta de temporada", en: "Seasonal fruit" },
    },
  },
  {
    short: { es: "MAR", en: "TUE" },
    day: { es: "Martes", en: "Tuesday" },
    traditional: {
      first: { es: "Macarrones a la boloñesa", en: "Macaroni Bolognese" },
      second: { es: "Merluza a la romana con ensalada", en: "Battered hake with salad" },
      dessert: { es: "Flan casero o naranja", en: "Homemade flan or orange" },
    },
    vegetarian: {
      first: { es: "Macarrones con tomate y albahaca", en: "Macaroni with tomato & basil" },
      second: { es: "Berenjenas rellenas de soja texturizada", en: "Stuffed eggplants with textured soy" },
      dessert: { es: "Naranja o yogur vegetal", en: "Orange or plant-based yogurt" },
    },
  },
  {
    short: { es: "MIÉ", en: "WED" },
    day: { es: "Miércoles", en: "Wednesday" },
    traditional: {
      first: { es: "Salmorejo cordobés con picatostes", en: "Cordoban salmorejo with croutons" },
      second: { es: "Lomo a la plancha con pimientos", en: "Grilled pork loin with peppers" },
      dessert: { es: "Plátano o natillas", en: "Banana or custard" },
    },
    vegetarian: {
      first: { es: "Salmorejo cordobés (sin jamón)", en: "Cordoban salmorejo (vegan)" },
      second: { es: "Wok de tofu y verduras con fideos", en: "Tofu & vegetable stir-fry noodles" },
      dessert: { es: "Plátano o compota", en: "Banana or apple compote" },
    },
  },
  {
    short: { es: "JUE", en: "THU" },
    day: { es: "Jueves", en: "Thursday" },
    traditional: {
      first: { es: "Arroz caldoso con pollo y verduras", en: "Brothy rice with chicken & veggies" },
      second: { es: "Croquetas caseras con ensalada", en: "Homemade croquettes with salad" },
      dessert: { es: "Pera o arroz con leche", en: "Pear or rice pudding" },
    },
    vegetarian: {
      first: { es: "Arroz caldoso de setas y alcachofas", en: "Mushroom & artichoke brothy rice" },
      second: { es: "Croquetas de espinacas y piñones", en: "Spinach & pine nut croquettes" },
      dessert: { es: "Pera o fruta de temporada", en: "Pear or seasonal fruit" },
    },
  },
  {
    short: { es: "VIE", en: "FRI" },
    day: { es: "Viernes", en: "Friday" },
    traditional: {
      first: { es: "Gazpacho andaluz o sopa de picadillo", en: "Andalusian gazpacho or soup" },
      second: { es: "Filete de ternera con patatas panadera", en: "Beef steak with baked potatoes" },
      dessert: { es: "Helado o mandarina", en: "Ice cream or tangerine" },
    },
    vegetarian: {
      first: { es: "Gazpacho andaluz tradicional", en: "Traditional Andalusian gazpacho" },
      second: { es: "Lasaña de verduras gratinada", en: "Roasted vegetable lasagna" },
      dessert: { es: "Mandarina o yogur de soja", en: "Tangerine or soy yogurt" },
    },
  },
  {
    short: { es: "SÁB", en: "SAT" },
    day: { es: "Sábado", en: "Saturday" },
    traditional: {
      first: { es: "Ensalada César con pollo", en: "Chicken Caesar salad" },
      second: { es: "Paella mixta tradicional", en: "Traditional mixed paella" },
      dessert: { es: "Macedonia de frutas", en: "Fresh fruit salad" },
    },
    vegetarian: {
      first: { es: "Ensalada mediterránea con aguacate", en: "Mediterranean avocado salad" },
      second: { es: "Paella de verduras de la huerta", en: "Garden vegetable paella" },
      dessert: { es: "Macedonia de frutas", en: "Fresh fruit salad" },
    },
  },
];

export const OTHER_DINING_HALLS = [
  { name: "Cartuja", campus: "Campus de Cartuja", img: "assets/dining/cartuja.jpg", dist: "22 min", transit: "14 min", car: "7 min" },
  { name: "Fuentenueva", campus: "Campus Fuentenueva", img: "assets/dining/fuentenueva.jpg", dist: "26 min", transit: "20 min", car: "12 min" },
  { name: "PTS", campus: "Parque Tecnológico de la Salud", img: "assets/dining/pts.jpg", dist: "1 h 10 min", transit: "38 min", car: "16 min" },
];

export const LIBRARIES_DATA = {
  main: {
    id: "bib_etsiit",
    name: { es: "Biblioteca ETSIIT", en: "ETSIIT Library" },
    floor: "P0",
    totalSeats: 220,
    normalOccupancy: 78,
    peakOccupancy: 94,
    hours: "08:30 – 20:30",
    noise: { es: "Silencio · 34 dB", en: "Quiet · 34 dB" },
  },
  alternatives: [
    {
      id: "bib_bellas_artes",
      name: { es: "Biblioteca Bellas Artes (Aynadamar)", en: "Fine Arts Library (Aynadamar)" },
      distance: "3 min",
      transit: "3 min",
      car: "2 min",
      occupancy: 44,
      freeSeats: 78,
    },
    {
      id: "bib_filosofia",
      name: { es: "Biblioteca Filosofía y Letras (Cartuja)", en: "Arts & Humanities Library (Cartuja)" },
      distance: "23 min",
      transit: "14 min",
      car: "7 min",
      occupancy: 48,
      freeSeats: 140,
    },
    {
      id: "bib_hospital_real",
      name: { es: "Sala de Estudio Hospital Real", en: "Hospital Real Study Hall" },
      distance: "24 min",
      transit: "16 min",
      car: "10 min",
      occupancy: 41,
      freeSeats: 94,
    },
    {
      id: "bib_economicas",
      name: { es: "Biblioteca Económicas (Cartuja)", en: "Economics Library (Cartuja)" },
      distance: "25 min",
      transit: "15 min",
      car: "8 min",
      occupancy: 61,
      freeSeats: 108,
    },
    {
      id: "bib_ciencias",
      name: { es: "Biblioteca de Ciencias (Fuentenueva)", en: "Sciences Library (Fuentenueva)" },
      distance: "28 min",
      transit: "20 min",
      car: "12 min",
      occupancy: 64,
      freeSeats: 112,
    },
    {
      id: "bib_pts",
      name: { es: "Biblioteca C. de la Salud (PTS)", en: "Health Sciences Library (PTS)" },
      distance: "1 h 10 min",
      transit: "38 min",
      car: "16 min",
      occupancy: 38,
      freeSeats: 210,
    },
  ],
};

export const CLUBS_DATA = [
  {
    id: "librelab",
    icon: "🐧",
    title: { es: "LibreLab UGR · Taller Linux & Git", en: "LibreLab UGR · Linux & Git Workshop" },
    schedule: { es: "Hoy · 17:30 – 19:30", en: "Today · 17:30 – 19:30" },
    location: "Aula 1.6 (Planta 1)",
    guideQuery: "A_16",
    desc: {
      es: "Sesión abierta de software libre, personalización de Linux y proyectos colaborativos.",
      en: "Open free-software session, Linux customization, and collaborative projects.",
    },
  },
  {
    id: "juegos_mesa",
    icon: "🎲",
    title: { es: "Club de Juegos de Mesa y Rol", en: "Board Games & RPG Club" },
    schedule: { es: "Hoy · 18:00 – 20:30", en: "Today · 18:00 – 20:30" },
    location: "Sala de Usos Múltiples (PB)",
    guideQuery: "Vestibulo",
    desc: {
      es: "Partidas abiertas de Catan, Carcassonne y one-shot de rol para nuevos miembros.",
      en: "Open games of Catan, Carcassonne, and beginner-friendly RPG one-shots.",
    },
  },
  {
    id: "robotica",
    icon: "🤖",
    title: { es: "Club de Robótica ETSIIT", en: "ETSIIT Robotics Club" },
    schedule: { es: "Mañana · 16:30 – 18:30", en: "Tomorrow · 16:30 – 18:30" },
    location: "Laboratorio 2.4 (Planta 2)",
    guideQuery: "L_24",
    desc: {
      es: "Prototipado con Arduino, sensores de distancia y preparación de robots velocistas.",
      en: "Arduino prototyping, distance sensors, and line-follower robot prep.",
    },
  },
  {
    id: "crochet",
    icon: "🧶",
    title: { es: "Club de Crochet y Manualidades", en: "Crochet & Crafts Club" },
    schedule: { es: "Mañana · 18:00 – 20:00", en: "Tomorrow · 18:00 – 20:00" },
    location: "Delegación de Estudiantes (PB)",
    guideQuery: "Delegacion_Estudiantes",
    desc: {
      es: "Espacio relajado entre clases para tejer, desconectar y compartir patrones.",
      en: "Relaxed space between lectures to crochet, unwind, and share patterns.",
    },
  },
  {
    id: "ciberseguridad",
    icon: "🛡️",
    title: { es: "Charla: Ciberseguridad & CTF", en: "Talk: Cybersecurity & CTF" },
    schedule: { es: "Viernes · 11:30 – 13:30", en: "Friday · 11:30 – 13:30" },
    location: "Salón de Actos (PB)",
    guideQuery: "Salon_Actos_PSS",
    desc: {
      es: "Introducción práctica a retos Capture The Flag, pentesting web y seguridad en redes.",
      en: "Hands-on introduction to Capture The Flag challenges, web pentesting and network security.",
    },
  },
  {
    id: "prog_competitiva",
    icon: "💻",
    title: { es: "Entrenamiento Programación Competitiva", en: "Competitive Programming Training" },
    schedule: { es: "Viernes · 17:00 – 19:00", en: "Friday · 17:00 – 19:00" },
    location: "Aula 2.1 (Planta 2)",
    guideQuery: "L_21",
    desc: {
      es: "Resolución de problemas algorítmicos en equipo preparando la clasificatoria AdaByron.",
      en: "Team algorithmic problem solving preparing for the AdaByron contest.",
    },
  },
  {
    id: "impresion3d",
    icon: "🖨️",
    title: { es: "Taller de Impresión 3D y Maker", en: "3D Printing & Maker Workshop" },
    schedule: { es: "Lunes · 16:00 – 18:00", en: "Monday · 16:00 – 18:00" },
    location: "Laboratorio 2.4 (Planta 2)",
    guideQuery: "L_24",
    desc: {
      es: "Diseño paramétrico rápido, laminado en PrusaSlicer y puesta en marcha de impresoras 3D.",
      en: "Quick parametric design, slicing in PrusaSlicer and 3D printer setup.",
    },
  },
  {
    id: "senderismo",
    icon: "🥾",
    title: { es: "Senderismo ETSIIT · Dehesa del Generalife", en: "ETSIIT Hiking · Dehesa del Generalife" },
    schedule: { es: "Sábado · 09:30 – 13:30", en: "Saturday · 09:30 – 13:30" },
    location: "Salida: Puerta Principal ETSIIT",
    guideQuery: "E_Desp_Principal",
    desc: {
      es: "Ruta guiada circular por los senderos de Granada abierta a todo el alumnado de la escuela.",
      en: "Guided circular hiking route around Granada trails open to all ETSIIT students.",
    },
  },
];

export const ADMIN_SERVICES_DATA = [
  {
    id: "secretaria",
    icon: "📋",
    title: { es: "Secretaría y Cita Previa", en: "Secretary's Office & Appointments" },
    location: "Planta Baja · Edificio Administrativo",
    hours: "09:00 – 14:00",
    desc: {
      es: "Certificados de notas, solicitudes generales, convalidaciones y matrícula.",
      en: "Academic transcripts, general requests, credit transfers, and enrollment.",
    },
  },
  {
    id: "conserjeria",
    icon: "🛎️",
    title: { es: "Conserjería e Información", en: "Reception & Lost & Found" },
    location: "Entrada Principal (Planta Baja)",
    hours: "08:00 – 21:00",
    desc: {
      es: "Llaves de aulas, objetos perdidos, incidencias técnicas y orientación básica.",
      en: "Classroom keys, lost & found, technical issues, and general guidance.",
    },
  },
  {
    id: "erasmus",
    icon: "🌍",
    title: { es: "Relaciones Internacionales (Erasmus / SICUE)", en: "International Office (Erasmus / SICUE)" },
    location: "Planta 1 · Despacho Movilidad",
    hours: "10:00 – 13:30",
    desc: {
      es: "Asesoramiento de destinos, acuerdos académicos y acreditación de idiomas.",
      en: "Destination advice, learning agreements, and language certificates.",
    },
  },
  {
    id: "practicas",
    icon: "💼",
    title: { es: "Prácticas de Empresa y Becas", en: "Internships & Scholarships" },
    location: "Planta 1 · Subdirección de Estudiantes",
    hours: "09:30 – 13:30",
    desc: {
      es: "Gestión de convenios Ícaro, becas UGR/MEFP y orientación profesional.",
      en: "Ícaro internship agreements, UGR/MEFP scholarships, and career guidance.",
    },
  },
];
