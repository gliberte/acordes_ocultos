# Reglas de Contenido y Línea Editorial - Acordes Ocultos

Este documento establece las directrices editoriales y el formato ganador para todos los futuros videos y guiones producidos para la cuenta de "Acordes Ocultos".

## 🎯 El Formato Ganador
* **Microhistorias con Tensión Narrativa:** Evitar la mera enumeración de datos curiosos genéricos. El contenido debe tener un arco de tensión definido.
* **Componentes Clave de un Hit:** Cada video debe incluir elementos de:
  - Conflicto o Rivalidad.
  - Tragedia, Muerte o Pérdida real.
  - Polémica, Dictaduras, Guerras o Protestas.
  - Mitos e Historias no contadas.
  - Errores fortuitos que cambiaron carreras.
  - Artista muy reconocible mundialmente.
  - Contexto histórico potente.
  - Una frase final o gancho que invite a la gente a debatir y comentar.

## ❤️ Primacía Absoluta: La Emoción y Experiencia Humana por Encima del Dato Técnico Frío (INNEGOCIABLE)
* **La Lección de los Datos (El Factor Humano es el Hit)**: Las métricas de audiencia confirman de manera categórica que las piezas que alcanzan millones de reproducciones y tasas de viralidad masiva por compartidos (*shares* vía DM >40%) son aquellas que tocan **la fibra emocional, la vulnerabilidad humana, el duelo, la superación y el destino de las personas** (ej. la muerte de Paquirri en *Marinero de Luces*, el cáncer terminal y la despedida de Bob Marley en *Redemption Song*, la plegaria de Jim Croce ante su paternidad y muerte prematura, o el luto de Juan Gabriel y Rocío Dúrcal en *Amor Eterno*).
* **Prohibición de Curiosidades Técnicas Frías**: Queda estrictamente prohibido fundamentar un video o guion en datos ingenieriles estériles, modelos de equipos o curiosidades técnicas aisladas (ej. «qué pedal de distorsión se usó», «a cuántos hercios se ecualizó la pista», «la técnica de microfonía invertida en la batería»). Este tipo de datos solo aburren o fragmentan a la audiencia general.
* **El Único Uso Permitido del Dato Técnico**: Un detalle técnico, acústico o de estudio **SOLO podrá mencionarse si es la consecuencia directa de un drama humano ineludible** (ej. la voz rota de un cantante grabando entre lágrimas, o el do sobreagudo de Camilo Sesto desafiando de rodillas a la censura). Si el detalle técnico no conmueve ni hace latir el corazón, **se descarta por completo**.
* **El Foco Innegociable**: El 90% del guion, los subtítulos y el copy debe enfocarse en:
  1. El conflicto humano íntimo, el miedo, el amor o la pérdida real.
  2. La música como testamento emocional o refugio espiritual, no como producto de laboratorio sonoro.
  3. La huella imborrable que esa experiencia humana dejó en la historia de la cultura.

## 🚀 Enfoque y Frecuencia Editorial
* **1 Reel Diario:** Enfoque editorial estricto. Cada historia propuesta debe resumirse en una sola frase sumamente potente. Ejemplos:
  - *"La canción que se usó como arma psicológica contra un dictador"*
  - *"El tema escrito desde las cenizas de una pérdida real"*
  - *"El concierto caótico que salvó una carrera al borde del abismo"*
* **Evitar Canibalización:** No publicar variantes muy parecidas cerca una de otra en el feed para evitar diluir el impacto.
* **Gancho de un Segundo:** El inicio del video (segundo cero) debe ser extremadamente claro, directo y con alta intriga, evitando introducciones genéricas o lentas.

## 💥 Temáticas Recomendadas (Doble o Nada)
* Temas que mezclan **Música + Historia + Alta Tensión**.
* Canciones vinculadas a hitos bélicos, censura institucional, caídas de carreras, muertes de figuras clave o misterios insondables del rock/pop clásico.

## 🛡️ Rigor Factual y Veracidad Histórica Absoluta (CERO ALUCINACIONES, CERO INVENTOS)
* **Precepto Sagrado Innegociable**: Tanto en los videos de *Acordes Ocultos*, *Historia en los Acordes*, *Destellos de Gloria*, *Catedrales de Leyenda*, como en las crónicas extendidas para *Substack*, **es rigurosamente obligatorio apegarse con estricta fidelidad a la verdad de los hechos comprobados**.
* **Tolerancia Cero a la Alucinación**: Queda terminantemente prohibido inventar anécdotas, alterar cronologías, falsear citas o atribuir diálogos, conflictos, cifras de ventas, acuerdos comerciales o reacciones psicológicas ficticias a los protagonistas. Cada dato, fecha, locación, modelo de instrumento o consola, testimonio y desenlace debe estar respaldado por registros hemerográficos, autobiografías oficiales, notas de producción o fuentes musicológicas contrastadas.
* **Distinción entre Poesía y Falsedad**:
  - La **sensibilidad poética y las metáforas líricas** son el vehículo para transmitir la hondura humana y la atmósfera emocional de la escena, pero **jamás deben sustituir, maquillar ni distorsionar los hechos objetivos**.
  - Si un detalle histórico no puede ser verificado o documentado de manera concluyente, **se descarta de inmediato** o se presenta de forma honesta como una hipótesis o mito de la época, sin hacerlo pasar por hecho certero.
* **Bloque de Fuentes Obligatorio en Crónicas de Substack**: Cada artículo extendido debe culminar con la sección `### 📚 Fuentes y Archivo Documental`, detallando de manera explícita la bibliografía, discografía, archivos hemerográficos y resoluciones judiciales o institucionales consultadas.

## 🎬 Cláusula Innegociable de 9 Escenas Visuales (Control de Calidad Técnico)
* **Requisito Técnico Inviolable**: Todo video producido para la cuenta debe estructurarse, renderizarse y publicarse obligatoriamente con **exactamente 9 escenas completas**, tanto en el bloque narrativo (`scenes` y `segments`) como en los activos visuales (`assets`, compuestos por 9 imágenes de escena + 1 imagen de fondo para portada).
* **Prohibición Total de Videos Truncados**: Queda terminantemente prohibido renderizar o dar por bueno cualquier video que contenga menos de las 9 escenas establecidas (e.g. 6 o 7 escenas por omisión de segmentos o fallbacks descalibrados).
* **Aserciones Automáticas del Sistema**: Los componentes de renderizado (`StoryVideo.tsx`) y los scripts de empaquetado (`publish-package.mjs`) cuentan con validaciones duras programadas para arrojar una excepción y abortar la compilación si el conteo de escenas es inferior a 9.

## 🎨 Coherencia Visual, Rigor Histórico e Identidad Fiel (INNEGOCIABLE)
* **Principio Rector Innegociable**: La **consistencia fisonómica**, el **rigor histórico** y la **coherencia interna** son preceptos absolutos e intransigentes de la cuenta. **Es preferible detener por completo una producción o esperar el restablecimiento de herramientas antes que utilizar imágenes con personajes genéricos, rostros desconectados o figuras que no se parezcan al artista real.**
* **Coherencia Absoluta de Personajes y Envejecimiento entre Escenas (INNEGOCIABLE)**:
  - **Preservación Fisonómica y de Rasgos**: Debe mantenerse estricta coherencia en los personajes entre escenas. Los rasgos faciales, estructura de ojos y mandíbula, peinados, complexión y elementos fisonómicos distintivos deben preservarse rigurosamente cuando se trata de la misma persona entre escenas de la secuencia.
  - **Coherencia en el Paso del Tiempo (Envejecimiento Verosímil)**: De igual forma, cuando la narrativa representa el paso del tiempo, las décadas o las estaciones, los rasgos de envejecimiento deben ser estrictamente coherentes con las primeras escenas de juventud (misma base fisonómica y mirada madurando orgánicamente con canas o arrugas), sin mutar al protagonista en un personaje genérico o irreconocible.
* **Uso de Fotografía Histórica y Documental Real (Internet / Dominio Público)**: Si una producción lo amerita, está plenamente permitido y recomendado utilizar fotografías reales tomadas a los artistas que se encuentren disponibles públicamente en internet. Estas fotos son una alternativa legítima e incluso un complemento de altísimo valor testimonial para enriquecer el mini documental, en la medida en que hayan sido tomadas en el contexto directo de la historia y su desenvolvimiento (como el caso emblemático del video con el tema *"Shine On You Crazy Diamond"* con la aparición real de Syd Barrett en Abbey Road en 1975).
* **Consistencia Fisonómica Estricta**: Si el mismo personaje aparece en múltiples escenas (ej. en diferentes edades, momentos o locaciones), las imágenes generadas por IA deben guardar exactamente la **misma fisonomía facial, etnia, estructura ósea, peinado y coherencia de vestuario/edad** a lo largo de toda la historia. Está prohibido tajantemente utilizar representaciones genéricas de banco de imágenes o figuras intercambiables que confundan al espectador.
* **Rigor Histórico y Étnico Absoluto**: La raza, la etnia, el género y los rasgos físicos característicos de los artistas o figuras históricas representadas deben respetarse de forma fidedigna. Jamás se debe alterar el género de un personaje histórico ni diluir su identidad real por simplificaciones de prompt.
* **Coherencia Interna de Escena**: Los elementos de atrezo, instrumentos, consolas, vestimentas y locaciones deben guardar rigurosa coherencia cronológica y documental con los hechos narrados (ej. micrófonos de época, consolas analógicas, ropa setentera/noventera).
* **Protocolo de Detención Obligatoria**: Si una herramienta de generación visual no puede reproducir el parecido fidedigno del artista debido a filtros o limitaciones técnicas (generando desconocidos o personajes genéricos), **la producción se detiene de inmediato** hasta emplear la herramienta, las fotografías documentales de época o las imágenes de anclaje/referencia (`ImagePaths`) que garanticen la fidelidad exacta.

## 📷 Naturalidad Documental, Variedad Visual y Emoción Musical

Directriz del usuario del 5 de octubre de 2026, aplicable a contenidos futuros.

* **Instantes vividos:** Las escenas deben emular fotografías auténticas de los protagonistas durante los hechos narrados. Componer desde la acción, la relación entre personas y el contexto histórico; evitar sesiones de fotos improbables y poses ajenas al acontecimiento.
* **Evitar el retrato grupal repetitivo:** No disponer por defecto a todos los integrantes mirando a cámara, alineados, escalonados o superpuestos como una mano de póker. Un retrato posado solo tiene sentido si el hecho narrado o una fotografía documental pertinente lo justifican; no debe convertirse en un patrón de la secuencia.
* **Variedad con propósito y Regla de Ritmo de Planos (INNEGOCIABLE):** Cambiar encuadres, distancias, puntos de vista, número de protagonistas y acciones según lo que ocurre en cada escena. **Queda prohibido abusar de primeros planos o planos medios repetitivos**: en un video de 9 escenas podrá haber **como máximo 2 primeros planos / planos medios cortos** reservados para los momentos de mayor carga emocional. Las demás escenas deben alternar deliberadamente **planos generales (*wide establishing shots*), planos enteros de cuerpo completo en movimiento (*full-body long shots*), vistas amplias de auditorios, pasillos, estudios colectivos o exteriores, y encuadres desde atrás o por encima del hombro**. Mantener el parecido facial sin obligar a todos los personajes a mirar a cámara ni a ocupar todo el encuadre. La variedad debe nacer de la historia, no de una plantilla de composiciones.
* **Sensación de documental real:** Priorizar gestos espontáneos, interacciones y entornos verosímiles de época. Las recreaciones deben conservar su identificación como tales y no presentarse como fotografías de archivo o pruebas del acontecimiento. La naturalidad visual nunca autoriza inventar hechos, llanto, diálogos o estados psicológicos no documentados.
* **Música como motor emocional:** Escuchar el fragmento seleccionado antes de cerrar la secuencia y planificar cómo sus frases, cambios de intensidad y momentos culminantes sostienen la tensión, el dramatismo y la emotividad de las imágenes y los subtítulos, respetando los formatos del canal. Buscar nostalgia, reconocimiento y conmoción desde la experiencia humana real y la canción.
* **Revisión antes de generar y renderizar:** Revisar las nueve escenas como conjunto para detectar poses, encuadres y soluciones visuales repetidos. Después evaluar el montaje con la música, no solo cada imagen aislada: cada escena debe avanzar la historia y aportar un matiz emocional propio.
* **Exclusividad de Escenas Sencillas (Cero Collages - INNEGOCIABLE)**:
  - Queda descartado el uso de composiciones tipo collage, pantalla dividida (*split-screen*) o montajes multicapa. Todas las escenas (1 a 9) deben ser **planos cinematográficos únicos, limpios y sencillos** (un solo encuadre documental enfocado en la acción, los personajes o el entorno), con el tercio inferior despejado o en penumbra para garantizar la legibilidad de los subtítulos y estrictamente sin texto generado por IA (`strictly NO text, NO letters, NO words, NO typography`).

## ✍️ Tono y Sentimiento Editorial
* **Tono Humano y Poético**: Evitar narrativas secas, netamente periodísticas, frías u objetivas. El guion, los subtítulos y los copys deben estar impregnados de sensibilidad artística, humanidad, alma y sentimiento lírico, conectando emocionalmente con la audiencia. Debe combinar de manera orgánica la información objetiva de la anécdota con la poesía, la metáfora y la belleza íntima de la historia, usando símiles y figuras retóricas sin diluir el rigor de los hechos históricos.
* **Calibración de Subtítulos vs. Copy**:
  - **Subtítulos en Pantalla (Video)**: Deben ser breves pero sin abandonar el estilo poético, reforzando la naturaleza emotiva, dramática o humorística de cada escena. No deben abreviarse tanto que parezcan una simple descripción o enumeración fría de hechos, ni explayarse tanto que no den tiempo al espectador a leerlos cómodamente en el tiempo que dure la escena en pantalla (pauta de referencia calibrada: **~18 a 24 palabras** para escenas de 10s en Reels, **~12 a 16 palabras** para escenas de ~6.6s en TikTok). El propósito es llegar al corazón de las personas con una historia bien narrada junto a su acompañamiento visual y el impacto sonoro de la música de fondo.
  - **Claridad Humana y Accesibilidad (Cero Vocabulario Rebuscado ni Clichés Grandilocuentes - INNEGOCIABLE)**:
    - Sin abandonar jamás la línea poética ni la belleza lírica, el lenguaje debe ser humano, natural, cálido y de ágil lectura.
    - **Prohibición de Muletillas Grandilocuentes y Superlativos Forzados**: Evitar el abuso reiterativo de palabras comodín o melodramáticas (*«abismo»*, *«réquiem»*, *«alma»*, *«eternidad»*, *«pureza»*, *«pacto de sangre»*). No romantizar el sufrimiento ajeno ni atribuir intenciones psicológicas ficticias a los protagonistas (ej. evitar «prefirió consumirse antes que mentir»; preferir la sobriedad humana: «su voz sigue acompañando a quienes encuentran en sus canciones algo de su propia historia»).
    - La emoción debe nacer de la verdad de los hechos y la memoria compartida, no de adjetivos desmedidos.
  - **Copy de Publicación (Texto del Post / Reels)**:
    - **Límite Estricto y Prevención de Truncamiento**: Rango óptimo recomendado: **~900 a 1.300 caracteres** (máximo absoluto 1.500 caracteres).
    - **Gancho Inicial Visible y Riguroso**: Las primeras 1 a 2 líneas (~100 a 125 caracteres) plantean intriga basada estrictamente en hechos documentados, sin exageraciones físicas o escenas no atestiguadas documentalmente.
    - **Estructura Ganadora en 4 Bloques Concisos**:
      1. *Gancho de apertura* (1-2 líneas).
      2. *Microhistoria esencial* (2 párrafos breves, emotivos y sobrios: el conflicto real y el giro histórico).
      3. *Cierre lírico y CTA dual (Conversación o Lectura)*:
         - **Opción A (Conversación / Memoria personal)**: Pregunta directa a la memoria viva del oyente (ej. *«¿Quién te puso esta canción por primera vez?»*, *«¿En qué momento de tu vida te acompañó este tema?»*).
         - **Opción B (Conversión a lectura / Crónica)**: Invitación clara y elegante a profundizar (ej. *«La historia completa y los documentos de archivo están en nuestra crónica extendida. Encuentras el enlace directo en el perfil»*).
      4. *Hashtags*: Entre 5 y 8 etiquetas bien seleccionadas.
* **Intriga del Gancho sin Spoilers**: La frase inicial (segundo cero) debe despertar la curiosidad y plantear una pregunta o tensión latente, pero evitando revelar todo el desenlace y los giros principales de la microhistoria en la primera línea. Debe sugerir y cautivar, no resumir todo el contenido de inmediato.

## 🖼️ Títulos, Portadas y Empaquetado de Post
* **Títulos Basados en la Historia**: El título principal de la publicación (`title` en el JSON) debe sugerir la anécdota o el misterio de la historia (ej. *"La canción de amor más 'terrorífica'"*).
* **Diseño de Portada de Reels (`cover.png`)**:
  - En la portada NO se redacta un título especial sugerente. Simplemente se coloca el **título de la canción** en el centro de la imagen y como subtítulo el **nombre del artista o banda**, usando tipografías retro de estilo cuidado y alta legibilidad.
  - La composición debe ser en formato vertical **9:16**, cuidando que los textos y elementos clave queden perfectamente centrados para verse impecables en el recorte cuadrado (**1:1**) de la cuadrícula de Instagram.
  - **No generar portadas en inglés**: Ya NO se genera `cover_eng.png`, única portada estándar `cover.png`.
* **Flexibilidad en el Cierre Reflexivo (Escena 9) y Prohibición Total de Tornamesas/Vinilos**:
  - **Prohibición Estricta de Clichés**: Queda terminantemente prohibido utilizar imágenes de tocadiscos, vinilos girando o agujas de reproducción en la escena final (escena 9) o en cualquier punto del video como recurso fácil de cierre.
  - **Opciones de Cierre Reflexivo (A Criterio Editorial)**: La escena 9 debe invitar al espectador al silencio, la catarsis y la reflexión profunda sobre el destino humano de la historia. Puede resolverse mediante dos vías igualmente válidas:
    1. *Metáfora visual poética*: Una imagen simbólica ligada al corazón conceptual de la canción (ej. el velero en el horizonte en *Marinero de Luces*, un banco solitario en un parque otoñal para *As Tears Go By*).
    2. *Cierre humano contextual con personajes*: Un plano cinematográfico íntimo, verosímil y adecuado al contexto de la historia con los propios protagonistas (ej. un instante de soledad contemplativa tras el éxito, la mirada serena en la vejez, el caminar alejándose entre la niebla o la complicidad silenciosa entre ellos).
  - **🚫 Prohibición de Describir Literalmente la Escena 9 en los Subtítulos (INNEGOCIABLE)**:
    - **La imagen ya habla por sí sola**: El espectador ya está contemplando la escena en pantalla. Queda estrictamente prohibido caer en el vicio redundante de describir textualmente lo que se ve para enganchar la reflexión (ej. PROHIBIDO: *«Una batería vacía en penumbra nos recuerda que...»*, *«Un velero en el mar nos demuestra que...»*, *«Verla caminar sola nos enseña que...»*).
    - **Remate Reflexivo Directo y Profundo**: El subtítulo de la escena 9 debe entrar **directamente a la reflexión filosófica, humana o poética sobre la historia**, sin muletillas descriptivas de la imagen (ej. PERMITIDO: *«Hay lealtades que ningún cheque en blanco puede comprar y silencios que valen más que toda la gloria del mundo»*). La imagen evoca en silencio mientras el texto golpea directo al corazón.
* **Inclusión en el Paquete**: La portada (`cover.png`) y el avance de Historias (`story_teaser.png`) se procesan automáticamente al publicar; se suben a Cloudflare R2, se guardan en la base de datos de Supabase y se envían directamente como documentos en el paquete final de Telegram.
* **Avance para Historias de Instagram (`story_teaser.png`)**:
  - En cada producción se compila una imagen vertical **9:16** (`1080 x 1920`) con una composición editorial en cuadrícula 2x2 de los 4 momentos visuales cumbre del video.
  - Incluye el badge de categoría, título de la historia, artista, marcos de película 35mm y botón de llamado a la acción (*"Nuevo Reel Disponible"*).

---

## 📰 Capa Editorial Escrita: Crónicas Extendidas (`articles/`)
Cada producción cuenta con una **crónica extendida de investigación profunda** en su **carpeta dedicada modular**:
* **Ruta**: `articles/<slug-del-tema>/`
* **Estándar Innegociable de Profundidad y Extensión (Directriz del usuario)**:
  - **Extensión mínima obligatoria**: **1.800 a 2.600 palabras** (tiempo de lectura real de **8 a 12 minutos**, tanto en `article.md` como en `article.en.md` cuando sea bilingüe). Quedan descartados los textos breves de 600–900 palabras (~3–4 minutos).
  - **Prohibición de «Reel alargado»**: La crónica **jamás** debe sentirse como un simple parafraseo expandido de las 9 escenas del Reel ni del copy de Instagram. Debe ofrecer un verdadero ensayo periodístico-literario con información, matices y contexto que no caben en 90 segundos:
    1. Contexto histórico, social, político o cultural de la época.
    2. Biografía íntima y antecedentes reales de los protagonistas (no solo el episodio puntual).
    3. Detalles documentados de la gestación, sesiones de estudio, decisiones creativas, fricciones o testimonios de época.
    4. Lectura humana y emocional de los versos clave y de lo que ocurrió después con la canción y sus protagonistas.
    5. Citas textuales verificadas y fuentes primarias reales (cero alucinaciones).
  - **Arquitectura mínima**: Prólogo inmersivo + **5 a 7 actos narrativos sustanciosos** (con 3 a 5 imágenes clave intercaladas de `images/`) + Epílogo humano + sección `### 📚 Fuentes y Archivo Documental`.
* **Estructura Interna Obligatoria**:
  - `article.md` (y `article.en.md` para *Secret Chords*): Texto completo de la crónica con frontmatter completo.
  - `images/`: Carpeta con fotografías históricas/fotogramas clave enlazados de forma relativa (`images/<archivo>`).
* **Enlace y Publicación Web Innegociable (100% Cloudflare R2 + Catálogo Local, CERO Supabase)**:
  - **Sin Supabase**: Por optimización de costos, NO se utiliza Supabase. La fuente de verdad del sitio web es **Cloudflare R2** (`catalog/stories_catalog.json` y `acordes-ocultos/catalog/stories_catalog.json`) respaldado por `web/src/data/stories_catalog.json`.
  - **Visibilidad controlada por Reel ID**: Una crónica solo se muestra públicamente en el sitio web cuando tiene registrado su `instagramUrl` (Reel ID de Instagram). Toda nueva producción debe registrarse en `web/src/data/stories_catalog.json` y subirse a Cloudflare R2 con `instagramUrl: null` hasta que se publique el Reel.
  - **Identificador y Aliases**: El JSON de la historia debe incluir `"slug"` y `"articleSlug"` apuntando a `articles/<slug-del-tema>/`, y `CHRONICLE_ALIASES` en `web/src/lib/stories.ts` debe registrar sus alias.
  - **Compilación y Bóveda**: Ejecutar siempre `npm run chronicle:sync` para compilar `web/src/data/chronicles.json` y `web/src/data/chronicles_en.json`, optimizar imágenes en `web/public/articles/<slug>/images/*.webp`, generar `lectura_movil.html` y sincronizar la Bóveda Maestra en Google Drive.

---

## 🎼 Segunda Categoría de Videos: "Historia en los Acordes"

Esta segunda línea editorial comparte el mismo formato técnico y visual que los videos de *Acordes Ocultos*, pero su propósito narrativo es diferente: en lugar de contar la anécdota *detrás* de una canción, estos videos narran la historia *dentro* de la letra.

### 🎯 Concepto Central
* **Narración desde la letra**: El contenido de cada video es la historia que cuenta la canción, no la historia de su creación.
* **Subtítulos poéticos**: Los subtítulos NO son la letra literal de la canción. Son una exposición poética, en tercera persona o narrativa, de lo que está ocurriendo en cada escena que la letra describe.
* **Visuales narrativos**: Las imágenes generadas representan las escenas, personajes y lugares que la letra evoca, no al artista ni al proceso de grabación.
* **Sincronización lírica**: El fragmento de audio usado en cada parte debe corresponder exactamente al segmento de la canción relacionado con las escenas que se están narrando.

### 📐 Estructura Multi-parte
Dado que algunas letras contienen narrativas más extensas que otras, los videos de esta categoría pueden dividirse en **una o más partes** de 60 segundos:
* **1 parte**: Para canciones con arco narrativo lineal y compacto (ej. baladas, country narrativo).
* **2 partes**: Para canciones con dos actos claros o una historia con clímax y desenlace diferenciados.
* **3+ partes**: Reservado para épicas líricas (ej. *"American Pie"*, *"Hotel California"*, *"Stairway to Heaven"*).
* Cada parte debe funcionar de forma autónoma como video, con su propio hook y cierre emocional.
* La convención de nombres de archivo para multiparte sigue el patrón: `slug-parte-1.json`, `slug-parte-2.json`.

### 🎨 Formato Visual
* Misma estética: 9:16, grano cinematográfico, paleta curada, tipografía retro.
* Los personajes de la historia (aunque sean ficticios) deben mantener **consistencia fisonómica** entre escenas y partes.
* El título de portada debe evocar la historia narrativa de la letra, no el nombre de la canción (ej. *"El hombre que buscó la lluvia"* en lugar de *"Smokey Mountain Rain"*).

### ✍️ Tono Narrativo Específico y Calibración de Subtítulos (Lineamiento Innegociable)
* **Textos Breves y de Ágil Lectura**: Deben ser más breves de lo usual en *Acordes Ocultos* (~10 a 14 palabras en Reels de 10s, ~8 a 11 palabras en TikTok de ~6.6s). Dar espacio para que la vista contemple la escena y el oído sienta la música.
* **Mayor Resonancia Poética sin Rebuscamientos**: El texto debe poseer profundidad lírica, metáfora, símil y contraste armónico con la escena, **sin describir la imagen de manera objetiva ni literal** (evitar «Vemos a dos jóvenes caminando»). 
* **Sencillez y Claridad Humana**: Evitar palabras barrocas, rebuscadas o lenguaje ampuloso. Expresar el sentimiento con palabras transparentes, hondas y de comprensión inmediata.
* **Equilibrio Perfecto**: La palabra escrita, la composición visual y el fragmento musical deben fundirse en una sola experiencia sensorial armónica.
* Usar la tercera persona o una voz poética omnisciente que "observa" y acompaña el latido íntimo de la historia.
* Cada frase debe tener su propio peso emocional, como el verso limpio y certero de un poema.

### 🏷️ Identificación en el Sistema
* El campo `topic` en el JSON debe ser: `"historia-en-los-acordes"`.
* Las portadas siguen la convención: `cover.png` (única portada en español para Reels/Instagram). No se genera portada en inglés (`cover_eng.png`).
* Los hashtags deben incluir `#HistoriaEnLosAcordes` como etiqueta identificadora de categoría.

### 🎵 Canciones Ideales para Esta Categoría (Banco de Ideas)
Canciones con narrativas ricas en personajes, escenarios y arcos emocionales:
* *"Hotel California"* — The Eagles (3 partes sugeridas)
* *"The House of the Rising Sun"* — The Animals (2 partes)
* *"Piano Man"* — Billy Joel (2-3 partes)
* *"American Pie"* — Don McLean (4-5 partes, épica histórica)
* *"Stairway to Heaven"* — Led Zeppelin (2 partes)
* *"Smokey Mountain Rain"* — Ronnie Milsap (1 parte)
* *"El Corrido de Pancho Villa"* — Corridos de frontera (2 partes)
* *"Thunder Road"* — Bruce Springsteen (2 partes)

---

## 🏆 Tercera Categoría de Videos: "Destellos de Gloria"

Esta categoría está consagrada a las **estrellas fugaces**: músicos y artistas que vivieron vidas cortas e intensas pero que brillaron como el sol, dejando una huella indeleble en la historia antes de su partida prematura (ej. Buddy Holly, Ritchie Valens, Janis Joplin, Jimi Hendrix, Kurt Cobain, Selena, Ian Curtis).
* **Directriz Editorial Central**: La estructura del video debe identificar rigurosamente los **9 eventos o hechos epistolares clave** que marcaron un quiebre o cambio decisivo en la vida personal y en la carrera artística del protagonista, distribuidos escena por escena (1 a 9).
* **Línea Artística y Narrativa**: Conserva exactamente la misma sensibilidad poética, emotividad, tensión humana y elegancia cinematográfica de *Acordes Ocultos*, evitando el tono enciclopédico o de obituario frío.
* **Campo `topic` en JSON**: `"destellos-de-gloria"`.
* **Hashtags**: Incluir `#DestellosDeGloria` y `#HistoriaDelRock`.

---

## 🏛️ Cuarta Categoría de Videos: "Catedrales de Leyenda"

Esta categoría celebra a los **monumentos vivos y leyendas longevas**: artistas y bandas que resistieron el paso del tiempo, reinventándose y transitando toda una vida de gloria, fama, superación y trascendencia a lo largo de décadas (ej. Paul McCartney, The Rolling Stones, Tina Turner, David Bowie, Bob Dylan, Elton John, Stevie Wonder).
* **Directriz Editorial Central**: La estructura del video debe identificar con precisión los **9 eventos o hechos epistolares clave** que representaron puntos de inflexión fundamentales tanto en su vida personal como en su evolución artística a lo largo de las distintas eras, distribuidos escena por escena (1 a 9).
* **Línea Artística y Narrativa**: Mantiene idéntica línea artística y emotiva que *Acordes Ocultos*, combinando el rigor del hito biográfico con metáforas líricas que enaltezcan la resistencia, la inmortalidad y el legado incombustible de la figura.
* **Campo `topic` en JSON**: `"catedrales-de-leyenda"`.
* **Hashtags**: Incluir `#CatedralesDeLeyenda`, `#HistoriaDelRock` y `#LeyendasDelRock`.

---

## ⚔️ Quinta Categoría de Videos: "Forjados en el Barro"

Esta categoría está consagrada a las **grandes bandas y agrupaciones colectivas que nacieron en la miseria, el hambre, los rechazos sistemáticos o la quiebra absoluta, y que escalaron contra todo pronóstico hasta la gloria universal** (ej. Queen, AC/DC, The Beatles, Aerosmith, Black Sabbath, Fleetwood Mac).
* **Directriz Editorial Central**: La narrativa debe explorar la **tensión de la hermandad frente a la adversidad extrema**: el frío de los cuartos compartidos, la falta de comida, los contratos leoninos, la bancarrota o las humillaciones iniciales, y el punto de no retorno donde una sola creación o decisión heroica cambió sus destinos para siempre.
* **Estructura en 9 Escenas**: Los 9 momentos clave deben mostrar el contraste entre el fango original (las privaciones, los trabajos precarios, la desesperación) y la ascensión a la eternidad cultural, culminando en la escena 9 con una **metáfora visual reflexiva y poética** (sin tocadiscos ni vinilos).
* **Línea Artística y Emocional**: Máxima primacía de la emoción humana, la vulnerabilidad y la resiliencia colectiva. Cero frialdad enciclopédica o técnica.
* **Campo `topic` en JSON**: `"forjados-en-el-barro"`.
* **Hashtags**: Incluir `#ForjadosEnElBarro`, `#HistoriaDelRock` y `#AcordesOcultos`.

---

## ⚡ Nueva Línea de Producción Dual: Instagram Reels (90s) & TikTok Cut (60s)

A partir de ahora, **todas las variantes y categorías** (*Acordes Ocultos*, *Historia en los Acordes*, *Destellos de Gloria*, *Catedrales de Leyenda* y *Forjados en el Barro*) cuentan con una arquitectura de publicación dual:

### 1. 🎬 Versión Estándar: Instagram Reels & Feed (90 Segundos)
* **Duración**: `90 segundos exactos` (`2700 frames` a 30fps).
* **Estructura**: `9 escenas de 10 segundos` cada una.
* **Tono**: Narrativa cinematográfica, pausada, poética y reflexiva.
* **Archivo de Salida**: `out/story.mp4`.

### 2. 📱 Versión Acelerada: TikTok Cut (60 Segundos Exactos)
* **Objetivo**: Maximizar el *completion rate* y retención algorítmica en TikTok.
* **Duración**: `60 segundos exactos` (`1800 frames` a 30fps).
* **Formato Ganador (Enfoque A)**:
  * Utiliza las **mismas 9 imágenes fotográficas** ya generadas para la producción (sin requerir nuevas imágenes).
  * Distribución de tiempo ágil: **~6.6 a 6.7 segundos por escena** (`60 / 9 = 6.66s`).
  * Subtítulos condensados y directos: adaptados para una lectura rápida, ágil y atractiva sin perder la esencia emocional ni el arco de tensión.
* **🛡️ Protocolo Estratégico de Blindaje Algorítmico («TikTok-Proofing»)**:
  * **Diferenciación de Plataformas**: Mientras que *Instagram Reels* tolera perfectamente una narrativa madura, directa y con rigor histórico crudo, *TikTok* cuenta con filtros automáticos de moderación sumamente estrictos que censuran, limitan o eliminan videos que contengan términos explícitos de violencia, heridas, sangre o muerte física.
  * **Copy Curado y Filtro de Suavizado Léxico (Obligatorio en JSON `<slug>-tiktok.json` y Copy TikTok)**:
    - En subtítulos en pantalla y en el texto del copy de TikTok, es mandatorio aplicar un **suavizado poético y metafórico** a todas las temáticas intensas (tragedias, guerras, atentados, censura, muertes):
      - ❌ *«murió desangrado»* ➔ ✅ *«perdió la vida en aquel fatídico instante»* / *«su vida se apagó en el camino»*.
      - ❌ *«cornada mortal»* / *«bala en el pecho»* ➔ ✅ *«tragedia en el ruedo»* / *«impacto que quebró su destino»*.
      - ❌ *«sangre»* / *«asesinato»* / *«matanza»* ➔ ✅ *«dolor»* / *«atentado»* / *«sombra»* / *«herida del destino»*.
  * De esta manera se preserva al 100% la veracidad y el peso emocional de la historia sin disparar las penalizaciones algorítmicas ni el baneo en TikTok.
* **Archivo de Salida**: `out/story_tiktok.mp4`.
* **Archivo de Datos**: `src/data/generated/<slug>-tiktok.json`.
* **Empaquetado y Publicación**: Ambas versiones se procesan, alojan en Cloudflare R2, registran en Supabase y se entregan en Telegram para publicación inmediata.

---

## 🖼️ Protocolo de Jerarquía para Generación de Imágenes (TRANSICIÓN AUTOMÁTICA OBLIGATORIA)

Para todas las producciones del proyecto (*Acordes Ocultos*, *Historia en los Acordes*, *Destellos de Gloria*, *Catedrales de Leyenda* y *Forjados en el Barro*), la generación visual sigue estrictamente este orden jerárquico:

1. **Primera Opción (Sandbox Interno)**:
   - Se intentará generar las imágenes utilizando las herramientas internas del sandbox (`generate_image` tool / Imagen sandbox).
   - Ventaja: Directo, rápido e integrado en el entorno de desarrollo, con soporte de anclaje fisonómico (`ImagePaths`).

2. **Segunda Opción / Contingencia Automática (Google Flow - OBLIGATORIO Y SIN PAUSAS INNECESARIAS)**:
   - **PROHIBIDO PAUSAR LA PRODUCCIÓN POR AGOTAMIENTO DE CUOTA DEL SANDBOX**: Si la cuota del sandbox está agotada o se agota a mitad del proceso de generación, el agente **DEBE pasar de inmediato y automáticamente a Google Flow (`npm run assets:flow`) para generar las imágenes restantes**, sin detenerse a consultar al usuario si desea esperar o pausar.
   - La producción solo se detendrá a consultar al usuario si Google Flow presenta un rechazo explícito por filtros de moderación/seguridad de contenido o si la sesión de Google Flow requiere inicio manual (`npm run flow:login`). De lo contrario, la ejecución de `npm run assets:flow` es inmediata y transparente.
   - Ventaja: Generación nativa en 9:16 de alta resolución con descarga directa en `public/videos/<slug>/`.

3. **Tercera Opción (ChatGPT — Bajo Indicación Expresa del Usuario o Agotamiento Total)**:
   - Se utilizará ChatGPT (`scripts/generate-chatgpt-images.mjs`) **únicamente cuando el usuario lo indique de forma explícita**, o en el caso excepcional de que tanto la herramienta interna como Google Flow tengan suspensión de tokens/cuota.

---

## 🚨 Inviolabilidad Argumental y Protocolo de Parada Obligatoria por Filtros de IA (INNEGOCIABLE)

1. **Inviolabilidad Absoluta del Argumento, Personajes y Escenas**:
   - **Ninguna escena, personaje, edad cronológica, hecho histórico ni núcleo dramático del guion aprobado se modificará, atenuará o eliminará para complacer los filtros de seguridad de una herramienta de IA externa (Google Flow u otras)**.
   - **Prohibición Total de Decisiones Unilaterales de Producción**: Queda estrictamente prohibido que el agente tome decisiones unilaterales que alteren el guion —como reemplazar niños por adultos, suprimir coprotagonistas, o cambiar locaciones y acciones clave— solo para lograr que un prompt sea aceptado por una herramienta de IA.

2. **Protocolo de Parada Obligatoria y Consulta Inmediata al Usuario**:
   - Si una herramienta de generación (Google Flow, sandbox u otra) rechaza un prompt por políticas de contenido (ej. presencia de niños o menores, conflictos bélicos, armas, fuego, heridas, dictaduras o tragedias reales) o por limitaciones de cuota técnica:
     - **LA PRODUCCIÓN SE DETIENE DE FORMA OBLIGATORIA E INMEDIATA**.
     - El agente **NO** debe intentar reformular el guion por su cuenta ni alterar los personajes a espaldas del usuario.
     - El agente debe informar de inmediato al usuario con total transparencia: qué escena y prompt fueron bloqueados, qué política o error se disparó, y someter a su consideración las opciones viables antes de tocar un solo fotograma.

3. **Vías de Contingencia Aprobadas**:
   - **Opción A (Fotografía Histórica Real y Documental de Archivo)**: Es la alternativa prioritaria. Si la IA no puede generar una escena histórica sensible o a un personaje de época (por censura de filtros o limitaciones fisonómicas), se recurre a fotografías históricas reales de dominio público o archivos de prensa, las cuales aportan un valor testimonial incalculable.
   - **Opción B (Imágenes de Anclaje / Composición)**: Uso de fotogramas ya validados o imágenes compuestas con aprobación previa del usuario.
   - **Opción C (Espera de Cuota del Sandbox)**: Esperar el restablecimiento de cuota de la herramienta nativa que sí permite generar la escena con rigor histórico.
   - **Opción D (Ajuste Consensuado con el Usuario)**: Cualquier variación del prompt o ángulo visual debe ser propuesta, discutida y aprobada explícitamente por el usuario antes de su ejecución.

---

## 🌐 Arquitectura Desacoplada y Publicación Web (Git + Cloudflare R2 + Catálogo Local como Fuente Maestra)

A fin de eliminar la dependencia de cuotas o caídas de bases de datos externas (como Supabase), rige de manera obligatoria la siguiente arquitectura para todas las producciones actuales y futuras:

1. **Fuente Maestra de la Web (`stories_catalog.json` + Cloudflare R2)**:
   - El archivo `web/src/data/stories_catalog.json` y el respaldo en Cloudflare R2 (`catalog/stories_catalog.json`) son la **fuente de verdad primaria, autónoma e inmutable** del catálogo público.
   - Toda nueva producción publicada mediante `scripts/publish-package.mjs` se registra automáticamente en `web/src/data/stories_catalog.json` mediante `scripts/update-catalog-story.mjs`.
   - Se actualiza la marca `isLatest: true` para el estreno más reciente y se vincula la crónica extendida y las portadas WebP.
   - El script sube el catálogo actualizado a Cloudflare R2 y ejecuta automáticamente `git add` y `git push origin main`, desplegando la producción a Vercel de inmediato.
   - **Supabase como Espejo Opcional**: Supabase actúa únicamente como espejo secundario no bloqueante. Si Supabase devuelve HTTP 402 (cuota excedida) o error de conexión, el proceso emite un aviso informativo pero **jamás interrumpe ni bloquea la publicación, la entrega a Telegram ni el despliegue web**.

2. **Gestión Desacoplada de Suscriptores, Mecenazgo y Libro Digital**:
   - **Pilar 1: El Libro Digital (Volumen 01) — $9.99 USD (Producto Comercial)**: Obra editorial completa de 28 crónicas históricas ilustradas con archivo hemerográfico y enlaces directos a los Reels de Instagram (@acordesocultos72), comercializada a precio cerrado de $9.99 USD en PDF interactivo y EPUB sin DRM. No se regala por correo para preservar el alto valor de la obra.
   - **Pilar 2: Mecenazgo Cultural Independiente ($3, $5, $10+ USD vía Gumroad `ryhupd`)**: Aporte voluntario libre y no transaccional destinado exclusivamente a cubrir costes de hemerografía, licencias de audio y servidores para mantener el archivo libre de publicidad invasiva. No incluye la obra completa de 28 crónicas.
   - **Pilar 3: Suscripción Gratuita (La Cofradía / Boletín)**: El endpoint `/api/subscribe` almacena los correos en Cloudflare R2 (`subscribers/subscribers.json`), notifica a Telegram y confirma la suscripción con la entrega semanal de nuevas crónicas y una **muestra exclusiva de 3 crónicas de colección de bienvenida**.



---

## ✨ Nueva Categoría: "Acordes Fantásticos"

**Concepto Central:** Categoría contemplativa, onírica y poética dedicada a **piezas musicales instrumentales, orquestales o clásicas** (sin letra ni anécdota biográfica obligatoria, ej. *Twinkling Lights Reverie* de Auni, música clásica de Debussy, Chopin, Satie, Vivaldi, o bandas sonoras cinematográficas).

### 🌌 Reglas Editoriales y Visuales de "Acordes Fantásticos"
* **Ficción Onírica Declarada (Sin Fricción Documental):** Al presentarse bajo el sello propio `topic: "acordes-fantasticos"` (**Acordes Fantásticos**), el espectador sabe desde el segundo cero que **no** se trata de una biografía histórica ni de hechos documentales, sino de un **viaje visual imaginado** nacido de las emociones que evoca la melodía.
* **9 Escenas con Arco Visual Continuo (INNEGOCIABLE):** Se mantiene la regla técnica de **exactamente 9 escenas** + portada (`cover_bg.png`), pero en lugar de 9 postales inconexas, deben conformar una **historia onírica continua** (mismo universo estético, paleta coherente y un hilo conductor simbólico que evoluciona en sincronía con la intensidad de la música).
* **Micro-Poesía Pura y Breve en Subtítulos:** Los subtítulos son breves frases de meditación, ingenio, asombro o poesía pura (**~10 a 16 palabras por escena**) que dejan respirar la música y las imágenes. Prohibidos los clichés vacíos de autoayuda.
* **Sin Crónica Extendida Obligatoria:** A diferencia de *Acordes Ocultos*, *Catedrales de Leyenda* o *Destellos de Gloria*, esta categoría **NO requiere crónica extendida de 1,800–2,600 palabras**. Se acompaña únicamente de un **copy poético inspiracional breve** para redes sociales (con botón de 1 toque en Telegram).
* **Estética de Portada y Encabezado:** Portada vertical 9:16 con título de la pieza y compositor/artista; encabezado estándar o navideño (`christmas-sleigh`) cuando sea una pieza invernal de diciembre.
