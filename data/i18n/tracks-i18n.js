/* =========================================================
   Tecnologia para Todos — Traduções do Hub e Novas Trilhas (ES/EN)
   ---------------------------------------------------------
   Cobre todos os cards de TPT_TRACKS e TPT_EXTRA_LESSONS (logic, html_css).
   ========================================================= */
(function (root) {
  'use strict';

  root.TPT_TRACKS_I18N = {
    es: {
      tracks: {
        logic: {
          levelTag: 'Nivel 0 · Empieza aquí',
          title: 'Lógica de Programación',
          description: 'Aprende a pensar como programador paso a paso, sin necesidad de escribir código.',
        },
        python: {
          levelTag: 'Ruta Principal',
          title: 'Python',
          description: 'Escribe tus primeros programas interactivos con listas, bucles y bibliotecas en el navegador.',
        },
        html_css: {
          levelTag: 'Tu primera página',
          title: 'HTML & CSS',
          description: 'Estructura textos, estilos, Flexbox y crea una página vitrina adaptable al celular.',
        },
        javascript: {
          levelTag: 'Próximamente',
          title: 'JavaScript',
          description: 'Agrega movimiento, eventos de clic y lógica dinámica a tus páginas web.',
        },
        git_github: {
          levelTag: 'Próximamente',
          title: 'Git & GitHub',
          description: 'Guarda versiones de tu código y publica tus proyectos gratis en internet.',
        },
      },
      lessons: {
        'logic-1': {
          title: 'La Computadora es Literal',
          subtitle: 'algoritmos · secuencia lógica · paso a paso',
          topics: [
            { name: 'Algoritmo', desc: 'Receta paso a paso' },
            { name: 'El orden importa', desc: 'Un paso tras otro' },
            { name: 'Claridad total', desc: 'Sin adivinar pasos' },
            { name: 'Objetivo', desc: 'Resolver un problema real' },
          ],
        },
        'logic-2': {
          title: 'Cajitas con Etiqueta',
          subtitle: 'variables · texto · número · verdadero o falso',
          topics: [
            { name: 'Nombre de la caja', desc: 'Identifica el dato' },
            { name: 'Texto', desc: 'Palabras entre comillas' },
            { name: 'Número', desc: 'Para sumar y comparar' },
            { name: 'Lógico', desc: 'Verdadero o Falso' },
          ],
        },
        'logic-3': {
          title: 'Caminos y Decisiones',
          subtitle: 'decisiones · SI · SI NO · condiciones',
          topics: [
            { name: 'Pregunta', desc: 'Evalúa una condición' },
            { name: 'SI es verdad', desc: 'Sigue por el camino A' },
            { name: 'SI NO', desc: 'Va por el camino B' },
            { name: 'Reglas claras', desc: 'Sin términos medios' },
          ],
        },
        'logic-4': {
          title: 'Sin Repetir a Mano',
          subtitle: 'bucles · repetir X veces · repetir mientras',
          topics: [
            { name: 'Cantidad exacta', desc: 'Repetir X veces' },
            { name: 'Condición abierta', desc: 'Mientras sea verdad' },
            { name: 'Punto de parada', desc: 'Evita correr sin fin' },
            { name: 'Ahorro', desc: 'Menos trabajo manual' },
          ],
        },
        'logic-5': {
          title: 'Divide y Vencerás',
          subtitle: 'bloques · funciones · puente hacia Python',
          topics: [
            { name: 'Bloques', desc: 'Partes pequeñas y claras' },
            { name: 'Reutilizar', desc: 'Llamar sin reescribir' },
            { name: 'Mantenimiento', desc: 'Corregir en un solo lugar' },
            { name: 'Siguiente paso', desc: '¡Listo para Python!' },
          ],
        },
        'web-1': {
          title: 'El Esqueleto de la Página',
          subtitle: 'etiquetas HTML · h1–h3 · p · strong',
          topics: [
            { name: '<tag>...</tag>', desc: 'Abre y cierra bloques' },
            { name: 'h1 hasta h3', desc: 'Títulos y subtítulos' },
            { name: '<p>', desc: 'Párrafos de texto' },
            { name: '<strong>', desc: 'Énfasis importante' },
          ],
        },
        'web-2': {
          title: 'Fotos, Enlaces y Listas',
          subtitle: 'img · alt · a · ul · li',
          topics: [
            { name: '<img src>', desc: 'Muestra imágenes' },
            { name: '<a href>', desc: 'Crea enlaces clicables' },
            { name: '<ul> y <li>', desc: 'Listas con viñetas' },
            { name: 'alt="..."', desc: 'Descripción accesible' },
          ],
        },
        'web-3': {
          title: 'Ordenando la Casa',
          subtitle: 'header · main · section · footer · div',
          topics: [
            { name: '<header>', desc: 'Encabezado arriba' },
            { name: '<main>', desc: 'Contenido principal' },
            { name: '<section>', desc: 'Bloques por tema' },
            { name: '<footer>', desc: 'Pie con contacto' },
          ],
        },
        'web-4': {
          title: 'Dando Vida con CSS',
          subtitle: 'selectores por etiqueta · .clase · colores · fuentes',
          topics: [
            { name: 'Etiqueta h1 { }', desc: 'Estila todas las etiquetas' },
            { name: '.clase { }', desc: 'Estilo solo donde quieras' },
            { name: 'color / background', desc: 'Texto y fondo' },
            { name: 'font-family', desc: 'Elección tipográfica' },
          ],
        },
        'web-5': {
          title: 'El Secreto del Diseño Limpio',
          subtitle: 'Box Model · padding · margin · border · border-radius',
          topics: [
            { name: 'padding', desc: 'Respiro por dentro' },
            { name: 'margin', desc: 'Distancia por fuera' },
            { name: 'border', desc: 'Contorno de la caja' },
            { name: 'border-radius', desc: 'Esquinas redondeadas' },
          ],
        },
        'web-6': {
          title: 'Alineando Todo sin Llorar',
          subtitle: 'Flexbox · display: flex · justify-content · align-items · gap',
          topics: [
            { name: 'display: flex', desc: 'Coloca lado a lado' },
            { name: 'justify-content', desc: 'Distribuye en horizontal' },
            { name: 'align-items', desc: 'Alinea en vertical' },
            { name: 'gap', desc: 'Espacio entre hijos' },
          ],
        },
        'web-7': {
          title: 'Tarjetas, Botones y Toque Final',
          subtitle: 'botón de contacto · box-shadow · :hover',
          topics: [
            { name: 'Botón-enlace', desc: '<a> con aspecto de botón' },
            { name: 'box-shadow', desc: 'Profundidad suave' },
            { name: ':hover', desc: 'Reacción al pasar el ratón' },
            { name: 'transition', desc: 'Animación ligera' },
          ],
        },
        'web-8': {
          title: 'Bonito en el Celular También',
          subtitle: 'max-width · flex-wrap · @media · Proyecto Final Vitrina',
          topics: [
            { name: 'max-width', desc: 'Nunca desborda la pantalla' },
            { name: 'flex-wrap: wrap', desc: 'Salto de línea natural' },
            { name: '@media', desc: 'Ajustes en celular' },
            { name: 'Proyecto Final', desc: 'Vitrina para descargar .html' },
          ],
        },
      },
      cards: {
        'l1-oque': {
          tag: 'Algoritmo',
          title: '¿Qué es un algoritmo?',
          text: 'Es simplemente una secuencia clara de pasos para realizar una tarea — como seguir una receta de cocina.',
          items: [
            { label: 'Entrada', text: 'Los ingredientes o datos iniciales' },
            { label: 'Pasos', text: 'Las acciones hechas en el orden exacto' },
            { label: 'Salida', text: 'El resultado listo al final' },
          ],
          tip: 'Ya usas algoritmos cada día: atar las agujetas, hacer café o cruzar la calle.',
        },
        'l1-ordem': {
          tag: 'Secuencia',
          title: '¿Por qué importa el orden?',
          text: 'La computadora hace exactamente lo que indicamos, línea por línea. Si el orden cambia, el resultado falla.',
          items: [
            { label: 'Correcto', text: '1. Ponerse la media → 2. Ponerse el zapato' },
            { label: 'Invertido', text: '1. Ponerse el zapato → 2. Intentar poner la media encima' },
          ],
          tip: 'Antes de programar en cualquier lenguaje, piensa primero en el orden lógico de los pasos.',
        },
        'l1-quiz': {
          tag: 'Mini-desafío',
          title: 'Ordena los pasos para preparar café',
          quiz: {
            question: '¿Qué secuencia sigue el orden lógico correcto para no desperdiciar nada?',
            options: [
              { id: 'a', label: '1. Beber de la taza → 2. Hervir agua → 3. Colar el café' },
              { id: 'b', label: '1. Hervir el agua → 2. Pasarla por el filtro con café → 3. Servir en la taza' },
              { id: 'c', label: '1. Servir en la taza → 2. Poner el café seco → 3. Lavar el termo' },
            ],
            explanation: 'Cada paso depende del anterior: primero calentamos el agua, luego filtramos el café y al final servimos.',
          },
        },
        'l1-resumo': {
          title: 'Dominaste la base',
          items: [
            { label: 'Algoritmo', text: 'es una secuencia finita de pasos claros' },
            { label: 'Literalidad', text: 'la computadora no adivina pasos omitidos' },
            { label: 'Orden', text: 'cambiar dos pasos altera todo el resultado' },
          ],
        },
        'l2-caixas': {
          tag: 'Variables',
          title: 'Guardando información en memoria',
          text: 'Imagina frascos transparentes con etiqueta al frente: cada frasco guarda un dato a la vez.',
          items: [
            { label: 'aluno', text: 'guarda "Carlos"' },
            { label: 'idade', text: 'guarda 22' },
            { label: 'inscrito', text: 'guarda Verdadero' },
          ],
          tip: 'Si guardas un valor nuevo en la misma caja, reemplaza el valor anterior.',
        },
        'l2-tipos': {
          tag: 'Tipos de datos',
          title: 'Tres tipos usados en el día a día',
          text: 'Conocer el tipo del dato evita errores clásicos, como intentar sumar un número telefónico como si fuera dinero.',
          items: [
            { label: 'Texto', text: 'Nombres, ciudades y mensajes ("Hola")' },
            { label: 'Número', text: 'Precios, notas y cantidades (10, 4.5)' },
            { label: 'Sí / No', text: '¿Luz encendida? ¿Pago aprobado?' },
          ],
          tip: 'Consejo práctico: guarda como número solo aquello que tenga sentido contar o calcular.',
        },
        'l2-quiz': {
          tag: 'Mini-desafío',
          title: 'Clasifica los valores de la ficha',
          quiz: {
            question: 'Para cidade = "Jaraguá", aulas = 5 y concluido = Verdadero, ¿cuáles son sus tipos en orden?',
            options: [
              { id: 'a', label: 'Texto, Número y Verdadero/Falso' },
              { id: 'b', label: 'Número, Texto y Verdadero/Falso' },
              { id: 'c', label: 'Texto, Verdadero/Falso y Número' },
            ],
            explanation: '"Jaraguá" va entre comillas (Texto), 5 representa cantidad (Número) y Verdadero es un estado lógico.',
          },
        },
        'l2-resumo': {
          title: 'Lo que quedó claro',
          items: [
            { label: 'Variable', text: 'guarda un dato con nombre fácil de recordar' },
            { label: 'Tipos', text: 'Texto, Número y Verdadero/Falso tienen usos distintos' },
            { label: 'Actualización', text: 'la caja siempre recuerda solo el último valor guardado' },
          ],
        },
        'l3-decisao': {
          tag: 'SI y SI NO',
          title: 'Decisiones simples en lo cotidiano',
          text: 'Los programas toman decisiones todo el tiempo comprobando si una afirmación es verdadera o falsa.',
          items: [
            { label: 'SI está lloviendo', text: 'Llevar paraguas antes de salir' },
            { label: 'SI NO', text: 'Ir solo con gorra o lentes' },
            { label: 'SI batería < 15%', text: 'Mostrar aviso para cargar' },
          ],
          tip: 'Solo UNO de los caminos (SI o SI NO) se ejecuta cada vez.',
        },
        'l3-quiz': {
          tag: 'Mini-desafío',
          title: '¿Qué camino elige el robot?',
          quiz: {
            question: 'Regla: SI nota >= 7 → "Aprobado", SI NO → "Repasar clase". Si nota = 6, ¿qué muestra?',
            options: [
              { id: 'a', label: '"Aprobado"' },
              { id: 'b', label: '"Repasar clase"' },
              { id: 'c', label: 'Muestra ambos mensajes juntos' },
            ],
            explanation: 'Como 6 no es mayor o igual a 7, la condición del SI es falsa y el flujo pasa al SI NO.',
          },
        },
        'l3-resumo': {
          title: 'Hoy practicaste decisiones',
          items: [
            { label: 'SI (if)', text: 'se ejecuta cuando la pregunta es verdadera' },
            { label: 'SI NO (else)', text: 'cubre la alternativa cuando da falso' },
            { label: 'Comparaciones', text: 'mayor, menor o igual guían la elección' },
          ],
        },
        'l4-tipos': {
          tag: 'Repeticiones',
          title: 'Dos formas de repetir tareas',
          text: 'En lugar de copiar la misma instrucción 50 veces, usamos un bucle adaptado al problema.',
          items: [
            { label: 'Repetir 5 veces', text: 'Cuando ya sabemos el total exacto (ej.: dar 5 vueltas)' },
            { label: 'Repetir MIENTRAS', text: 'Cuando no sabemos cuántas veces (ej.: enjuagar mientras haya espuma)' },
            { label: 'Condición de salida', text: '¡Asegura siempre que la condición cambie alguna vez!' },
          ],
          tip: 'En código real, “para cada / X veces” pasa a for, y “mientras” pasa a while.',
        },
        'l4-quiz': {
          tag: 'Mini-desafío',
          title: 'Elige el bucle ideal',
          quiz: {
            question: '¿En qué situación tiene más sentido usar “Repetir MIENTRAS” en vez de un número fijo?',
            options: [
              { id: 'a', label: 'Escribir los días de la semana del 1 al 7' },
              { id: 'b', label: 'Mostrar los 3 botones fijos del menú' },
              { id: 'c', label: 'Pedir la contraseña hasta que la persona acierte o cancele' },
            ],
            explanation: 'No sabemos cuántos intentos necesitará la persona de antemano, así que dependemos de una condición.',
          },
        },
        'l4-resumo': {
          title: 'Repeticiones sin esfuerzo',
          items: [
            { label: 'Conteo fijo', text: 'ideal cuando la cantidad de veces es conocida' },
            { label: 'MIENTRAS', text: 'ideal cuando la parada depende de un evento' },
            { label: 'Seguridad', text: 'todo bucle necesita un criterio claro para detenerse' },
          ],
        },
        'l5-blocos': {
          tag: 'Organización',
          title: 'Dividiendo problemas grandes en bloques',
          text: 'Una aplicación completa parece enorme, pero por dentro está hecha de pequeños bloques con una tarea cada uno.',
          items: [
            { label: 'Bloque Calcular Envío', text: 'Calcula entrega según el código postal' },
            { label: 'Bloque Confirmar Pedido', text: 'Valida los artículos y finaliza' },
            { label: 'En Python', text: 'Estos bloques tienen nombres propios (funciones y módulos)' },
          ],
          tip: 'Dividir en etapas pequeñas hace que cualquier bug sea mucho más fácil de encontrar.',
        },
        'l5-quiz': {
          tag: 'Mini-desafío',
          title: 'Pensamiento modular en acción',
          quiz: {
            question: 'Si un sitio usa el mismo cálculo de descuento en 5 pantallas, ¿qué ventaja tiene aislarlo en un bloque?',
            options: [
              { id: 'a', label: 'La computadora queda obligada a usar modo oscuro' },
              { id: 'b', label: 'Reutilizas el bloque y, si cambia la regla, editas en un solo lugar' },
              { id: 'c', label: 'Ya no hace falta probar el programa' },
            ],
            explanation: 'Separar responsabilidades evita código repetido y facilita futuras correcciones.',
          },
        },
        'l5-resumo': {
          title: '¡Lógica completada! Rumbo al código',
          items: [
            { label: 'Descomposición', text: 'problemas grandes pasan a ser bloques fáciles' },
            { label: 'Reutilización', text: 'el mismo bloque sirve en varias partes del sistema' },
            { label: 'Puente listo', text: '¡ya entiendes variables, SI/SI NO y bucles para aprender Python!' },
          ],
        },
        'w1-tags': {
          tag: 'HTML Básico',
          title: 'Cómo funcionan las etiquetas HTML',
          text: 'HTML da estructura y significado al texto de la página usando etiquetas entre < y >.',
          items: [
            { label: '<h1>Título</h1>', text: 'Título principal de la página' },
            { label: '<h2> / <h3>', text: 'Subtítulos para organizar secciones' },
            { label: '<p>Párrafo</p>', text: 'Textos comunes del contenido' },
            { label: '<strong>Destaque</strong>', text: 'Pone palabras clave en negrita' },
          ],
          tip: 'Casi toda etiqueta que abre con <tag> debe cerrarse con </tag>.',
        },
        'w1-esqueleto': {
          tag: 'Primera página',
          title: 'Tu primera tarjeta de presentación',
          tip: '¡Haz clic en el botón de abajo para abrir el Modo Web y ver el resultado al instante!',
        },
        'w1-resumo': {
          title: 'Esqueleto armado',
          items: [
            { label: '<h1>–<h3>', text: 'crean la jerarquía de títulos' },
            { label: '<p>', text: 'separa textos en párrafos legibles' },
            { label: '<strong>', text: 'destaca términos con peso y significado' },
          ],
        },
        'w2-atributos': {
          tag: 'Atributos',
          title: 'Configurando etiquetas con atributos',
          text: 'Los atributos son datos extra escritos en la etiqueta de apertura para indicar rutas o enlaces.',
          items: [
            { label: 'src y alt', text: '<img src="..." alt="Descripción de la foto">' },
            { label: 'href', text: '<a href="#contacto">Ir a contacto</a>' },
            { label: '<ul> + <li>', text: 'Lista con viñetas usando un <li> por ítem' },
          ],
          tip: 'Completa siempre alt="..." en las imágenes: ayuda a lectores de pantalla y se muestra si la imagen falla.',
        },
        'w2-exemplo': {
          tag: 'Práctica',
          title: 'Perfil con avatar, lista y enlace',
          tip: 'Aquí usamos una imagen SVG incrustada para funcionar 100% sin conexión.',
        },
        'w2-resumo': {
          title: 'Página más completa',
          items: [
            { label: '<img>', text: 'muestra imágenes con alt accesible' },
            { label: '<a href>', text: 'conecta secciones o direcciones externas' },
            { label: '<ul> y <li>', text: 'organizan listas de elementos' },
          ],
        },
        'w3-semantica': {
          tag: 'Semántica',
          title: 'Cada parte en su lugar',
          text: 'Usar etiquetas semánticas ayuda a lectores de pantalla, buscadores y otros desarrolladores.',
          items: [
            { label: '<header>', text: 'Logo, nombre de la página y saludo inicial' },
            { label: '<main>', text: 'Área principal exclusiva del contenido' },
            { label: '<section> y <div>', text: '<section> agrupa temas; <div> apoya el diseño' },
            { label: '<footer>', text: 'Créditos, ciudad y enlaces finales' },
          ],
          tip: 'Piénsalo como una casa: header es la fachada, main las habitaciones y footer el patio.',
        },
        'w3-codigo': {
          tag: 'Estructura',
          title: 'Esqueleto semántico completo',
          tip: 'En el Modo Web puedes cambiar los textos dentro de <header> y <footer>.',
        },
        'w3-resumo': {
          title: 'Casa organizada',
          items: [
            { label: '<header> y <footer>', text: 'definen inicio y cierre de la página' },
            { label: '<main>', text: 'envuelve el contenido central' },
            { label: '<section> / <div>', text: 'separan temas y grupos visuales' },
          ],
        },
        'w4-css': {
          tag: 'CSS Esencial',
          title: 'HTML es el hueso, CSS la ropa y colores',
          text: 'En CSS elegimos UN elemento (selector) y definimos sus propiedades visuales.',
          items: [
            { label: 'Selector de etiqueta', text: 'p { color: #334155; } aplica a todos los <p>' },
            { label: 'Selector .clase', text: 'class="destaque" en HTML pasa a .destaque { ... }' },
            { label: 'Colores hex', text: '#131B3A (azul marino) y #FACC15 (amarillo sol)' },
          ],
          tip: 'Recuerda el punto delante del nombre de clase en CSS: .destaque.',
        },
        'w4-pratica': {
          tag: 'Colores & Fuentes',
          title: 'Aplicando clases y colores',
          tip: 'Cambia el valor de background en .aviso a #5EEAD4 en el editor CSS y míralo en vivo.',
        },
        'w4-resumo': {
          title: 'Primeros estilos listos',
          items: [
            { label: 'Selector de etiqueta', text: 'aplica reglas a todos los elementos iguales' },
            { label: 'Selector .clase', text: 'estila solo elementos con class="..."' },
            { label: 'color / background', text: 'controlan contraste e identidad visual' },
          ],
        },
        'w5-boxmodel': {
          tag: 'Box Model',
          title: 'Todo en el navegador es una caja',
          text: 'Un buen diseño depende de espaciados cuidados. En CSS cada caja tiene espacio interior y exterior:',
          items: [
            { label: 'padding', text: 'Espacio entre el texto y el borde (interior)' },
            { label: 'margin', text: 'Distancia hacia elementos vecinos (exterior)' },
            { label: 'border + radius', text: 'Línea de contorno y esquinas suavizadas' },
          ],
          tip: 'Regla simple: si algo se ve apretado, sube el padding; si está pegado, sube el margin.',
        },
        'w5-card': {
          tag: 'Tarjeta estilizada',
          title: 'Creando una tarjeta con respiro',
          tip: 'Prueba cambiar border-radius a 0px o 28px en el Modo Web para notar la diferencia.',
        },
        'w5-resumo': {
          title: 'Espaciado profesional',
          items: [
            { label: 'padding', text: 'da aire dentro de la caja' },
            { label: 'margin', text: 'crea distancia entre elementos' },
            { label: 'border-radius', text: 'suaviza esquinas de botones y tarjetas' },
          ],
        },
        'w6-flex': {
          tag: 'Flexbox',
          title: 'El padre manda, los hijos se alinean',
          text: 'Por defecto los bloques van uno debajo del otro. Con display: flex en el padre, quedan lado a lado.',
          items: [
            { label: 'justify-content', text: 'center, space-between o flex-start' },
            { label: 'align-items', text: 'center alinea verticalmente al medio' },
            { label: 'gap: 16px', text: 'Espacio limpio entre hijos sin trucos' },
          ],
          tip: 'Recuerda: quien recibe display: flex es el contenedor padre.',
        },
        'w6-codigo': {
          tag: 'Flex en práctica',
          title: 'Barra superior y fila de tarjetas',
          tip: 'Prueba cambiar space-between por center en .topo.',
        },
        'w6-resumo': {
          title: 'Diseño desbloqueado',
          items: [
            { label: 'display: flex', text: 'activa alineación en fila para los hijos' },
            { label: 'justify-content / align-items', text: 'alinean en ambos ejes' },
            { label: 'gap', text: 'separa elementos con limpieza' },
          ],
        },
        'w7-interacao': {
          tag: 'Acabado',
          title: 'Detalles que dan vida a la página',
          text: 'Sombra discreta y respuesta al pasar el cursor hacen los botones más atractivos.',
          items: [
            { label: 'inline-block', text: 'Permite dar padding correcto a enlaces <a>' },
            { label: 'box-shadow', text: '0 8px 20px rgba(...) crea elevación suave' },
            { label: ':hover', text: 'Cambia color o sube 2px al pasar el cursor' },
          ],
          tip: 'Usa display: inline-block en enlaces-botón para aplicar padding en los cuatro lados.',
        },
        'w7-exemplo': {
          tag: 'Botón + Sombra',
          title: 'Tarjeta con sombra y botón animado',
          tip: '¡Pasa el cursor sobre el botón azul en la vista previa!',
        },
        'w7-resumo': {
          title: 'Aspecto refinado',
          items: [
            { label: 'box-shadow', text: 'resalta tarjetas sobre el fondo' },
            { label: ':hover', text: 'ofrece respuesta visual al cursor' },
            { label: 'Enlace-botón', text: 'facilita acciones de contacto' },
          ],
        },
        'w8-responsivo': {
          tag: 'Responsividad',
          title: 'Tres reglas para lucir bien en el celular',
          text: 'Más de la mitad de las personas navegan desde el teléfono. ¡Evitar el scroll lateral es clave!',
          items: [
            { label: 'max-width: 960px', text: 'Limita el ancho en monitor sin romper el móvil' },
            { label: 'flex-wrap: wrap', text: 'Permite bajar tarjetas a la siguiente línea' },
            { label: '@media (max-width: 600px)', text: 'Aplica ajustes en pantallas estrechas' },
          ],
          tip: '¡Con flex-wrap: wrap y flex: 1 1 220px las tarjetas se adaptan casi solas!',
        },
        'w8-projeto-vitrine': {
          tag: 'Proyecto Final · HTML & CSS',
          title: 'Proyecto Final: Página Vitrina Completa',
          items: [
            { label: 'Encabezado', text: 'Marca y mensaje principal' },
            { label: '3 tarjetas destacadas', text: 'Imagen SVG incrustada, título y descripción' },
            { label: 'Descargar .html', text: '¡En el Modo Web descargas tu sitio listo!' },
          ],
          buttonLabel: '🌐 Abrir Proyecto en Modo Web',
          tip: 'Edita los textos con tus ideas y usa “Descargar .html” en el Modo Web para guardar tu archivo.',
        },
        'w8-resumo': {
          title: '¡Ruta HTML & CSS completada!',
          items: [
            { label: 'HTML Semántico', text: 'títulos, imágenes, enlaces y secciones' },
            { label: 'CSS & Box Model', text: 'colores, tipografía, padding y bordes' },
            { label: 'Flexbox + @media', text: 'diseños geniales en PC y celular' },
          ],
        },
      },
    },

    en: {
      tracks: {
        logic: {
          levelTag: 'Level 0 · Start here',
          title: 'Programming Logic',
          description: 'Learn how to think like a programmer step by step, with no code typing needed.',
        },
        python: {
          levelTag: 'Core Path',
          title: 'Python',
          description: 'Write your first interactive programs with lists, loops, and libraries right in your browser.',
        },
        html_css: {
          levelTag: 'Your first web page',
          title: 'HTML & CSS',
          description: 'Structure text, styles, Flexbox layouts, and build a responsive showcase web page.',
        },
        javascript: {
          levelTag: 'Coming soon',
          title: 'JavaScript',
          description: 'Add interactivity, click events, and dynamic logic to your web pages.',
        },
        git_github: {
          levelTag: 'Coming soon',
          title: 'Git & GitHub',
          description: 'Version your code safely and publish your projects online for free.',
        },
      },
      lessons: {
        'logic-1': {
          title: 'Computers Are Literal',
          subtitle: 'algorithms · logical sequence · step by step',
          topics: [
            { name: 'Algorithm', desc: 'Step-by-step recipe' },
            { name: 'Order matters', desc: 'One step after another' },
            { name: 'Full clarity', desc: 'No skipped steps' },
            { name: 'Goal', desc: 'Solve a real problem' },
          ],
        },
        'logic-2': {
          title: 'Labeled Boxes',
          subtitle: 'variables · text · number · true or false',
          topics: [
            { name: 'Box label', desc: 'Names the data' },
            { name: 'Text', desc: 'Words inside quotes' },
            { name: 'Number', desc: 'For math & comparing' },
            { name: 'Boolean', desc: 'True or False' },
          ],
        },
        'logic-3': {
          title: 'Paths & Choices',
          subtitle: 'decisions · IF · ELSE · conditions',
          topics: [
            { name: 'Question', desc: 'Tests a condition' },
            { name: 'IF true', desc: 'Follows path A' },
            { name: 'ELSE', desc: 'Takes path B' },
            { name: 'Clear rules', desc: 'No ambiguity' },
          ],
        },
        'logic-4': {
          title: 'Stop Repeating by Hand',
          subtitle: 'loops · repeat N times · repeat while',
          topics: [
            { name: 'Fixed count', desc: 'Repeat N times' },
            { name: 'Open condition', desc: 'While it stays true' },
            { name: 'Stop point', desc: 'Prevents infinite loops' },
            { name: 'Time saver', desc: 'Less manual work' },
          ],
        },
        'logic-5': {
          title: 'Divide and Conquer',
          subtitle: 'blocks · functions · bridge to Python',
          topics: [
            { name: 'Blocks', desc: 'Small clear parts' },
            { name: 'Reuse', desc: 'Call without rewriting' },
            { name: 'Maintenance', desc: 'Fix in one place' },
            { name: 'Next step', desc: 'Ready for Python!' },
          ],
        },
        'web-1': {
          title: 'The Page Skeleton',
          subtitle: 'HTML tags · h1–h3 · p · strong',
          topics: [
            { name: '<tag>...</tag>', desc: 'Opens and closes blocks' },
            { name: 'h1 to h3', desc: 'Headings & subheadings' },
            { name: '<p>', desc: 'Text paragraphs' },
            { name: '<strong>', desc: 'Important emphasis' },
          ],
        },
        'web-2': {
          title: 'Images, Links & Lists',
          subtitle: 'img · alt · a · ul · li',
          topics: [
            { name: '<img src>', desc: 'Displays images' },
            { name: '<a href>', desc: 'Clickable links' },
            { name: '<ul> and <li>', desc: 'Bulleted lists' },
            { name: 'alt="..."', desc: 'Accessible text' },
          ],
        },
        'web-3': {
          title: 'Organizing the House',
          subtitle: 'header · main · section · footer · div',
          topics: [
            { name: '<header>', desc: 'Top banner' },
            { name: '<main>', desc: 'Primary content' },
            { name: '<section>', desc: 'Topic blocks' },
            { name: '<footer>', desc: 'Bottom contact area' },
          ],
        },
        'web-4': {
          title: 'Bringing Color with CSS',
          subtitle: 'tag selectors · .class · colors · fonts',
          topics: [
            { name: 'Tag h1 { }', desc: 'Styles matching tags' },
            { name: '.class { }', desc: 'Targeted styling' },
            { name: 'color / background', desc: 'Text and fills' },
            { name: 'font-family', desc: 'Font choice' },
          ],
        },
        'web-5': {
          title: 'Secret of Clean Design',
          subtitle: 'Box Model · padding · margin · border · border-radius',
          topics: [
            { name: 'padding', desc: 'Inner breathing room' },
            { name: 'margin', desc: 'Outer spacing' },
            { name: 'border', desc: 'Box outline' },
            { name: 'border-radius', desc: 'Rounded corners' },
          ],
        },
        'web-6': {
          title: 'Aligning Without Tears',
          subtitle: 'Flexbox · display: flex · justify-content · align-items · gap',
          topics: [
            { name: 'display: flex', desc: 'Places side by side' },
            { name: 'justify-content', desc: 'Horizontal spacing' },
            { name: 'align-items', desc: 'Vertical alignment' },
            { name: 'gap', desc: 'Space between items' },
          ],
        },
        'web-7': {
          title: 'Cards, Buttons & Polish',
          subtitle: 'contact button · box-shadow · :hover',
          topics: [
            { name: 'Button link', desc: '<a> styled like button' },
            { name: 'box-shadow', desc: 'Soft depth' },
            { name: ':hover', desc: 'Mouse hover effect' },
            { name: 'transition', desc: 'Smooth motion' },
          ],
        },
        'web-8': {
          title: 'Great on Mobile Too',
          subtitle: 'max-width · flex-wrap · @media · Capstone Showcase',
          topics: [
            { name: 'max-width', desc: 'Never overflows screen' },
            { name: 'flex-wrap: wrap', desc: 'Natural line wrapping' },
            { name: '@media', desc: 'Mobile adjustments' },
            { name: 'Capstone', desc: 'Downloadable .html site' },
          ],
        },
      },
      cards: {
        'l1-oque': {
          tag: 'Algorithm',
          title: 'What is an algorithm?',
          text: 'It is simply a clear sequence of steps to perform a task — just like following a recipe.',
          items: [
            { label: 'Input', text: 'Starting ingredients or data' },
            { label: 'Steps', text: 'Actions executed in exact order' },
            { label: 'Output', text: 'The finished result at the end' },
          ],
          tip: 'You already use algorithms every day: tying shoes, brewing coffee, or crossing a street.',
        },
        'l1-ordem': {
          tag: 'Sequence',
          title: 'Why does order matter?',
          text: 'Computers follow instructions literally, line by line. Swapping two steps breaks the outcome.',
          items: [
            { label: 'Correct', text: '1. Put on socks → 2. Put on shoes' },
            { label: 'Backwards', text: '1. Put on shoes → 2. Try putting socks over them' },
          ],
          tip: 'Before coding in any language, always think through the logical order of steps first.',
        },
        'l1-quiz': {
          tag: 'Mini-challenge',
          title: 'Order the steps to brew coffee',
          quiz: {
            question: 'Which sequence follows the right logical order without wasting anything?',
            options: [
              { id: 'a', label: '1. Drink from mug → 2. Boil water → 3. Brew coffee grounds' },
              { id: 'b', label: '1. Boil water → 2. Pour through filter with grounds → 3. Serve in mug' },
              { id: 'c', label: '1. Serve in mug → 2. Add dry coffee grounds → 3. Wash carafe' },
            ],
            explanation: 'Each step builds on the previous one: first heat water, then brew through the filter, then serve.',
          },
        },
        'l1-resumo': {
          title: 'Core foundation mastered',
          items: [
            { label: 'Algorithm', text: 'is a finite sequence of clear steps' },
            { label: 'Literalness', text: 'computers never guess skipped steps' },
            { label: 'Order', text: 'changing step order changes the result' },
          ],
        },
        'l2-caixas': {
          tag: 'Variables',
          title: 'Storing data in memory',
          text: 'Picture clear labeled jars on a shelf: each jar holds one value at a time.',
          items: [
            { label: 'aluno', text: 'holds "Carlos"' },
            { label: 'idade', text: 'holds 22' },
            { label: 'inscrito', text: 'holds True' },
          ],
          tip: 'Putting a new value inside the same box replaces the previous value.',
        },
        'l2-tipos': {
          tag: 'Data types',
          title: 'Three everyday data types',
          text: 'Knowing the type avoids classic mistakes like adding a phone number as if it were currency.',
          items: [
            { label: 'Text', text: 'Names, cities, and messages ("Hello")' },
            { label: 'Number', text: 'Prices, grades, and counts (10, 4.5)' },
            { label: 'Yes / No', text: 'Lamp turned on? Payment approved?' },
          ],
          tip: 'Practical rule: only store something as a number if counting or math makes sense.',
        },
        'l2-quiz': {
          tag: 'Mini-challenge',
          title: 'Classify the record values',
          quiz: {
            question: 'For cidade = "Jaraguá", aulas = 5, and concluido = True, what are their types in order?',
            options: [
              { id: 'a', label: 'Text, Number, and True/False' },
              { id: 'b', label: 'Number, Text, and True/False' },
              { id: 'c', label: 'Text, True/False, and Number' },
            ],
            explanation: '"Jaraguá" has quotes (Text), 5 represents quantity (Number), and True is a boolean state.',
          },
        },
        'l2-resumo': {
          title: 'Key takeaways',
          items: [
            { label: 'Variable', text: 'stores data under a clear label' },
            { label: 'Types', text: 'Text, Number, and True/False serve distinct roles' },
            { label: 'Updates', text: 'a variable always remembers its latest stored value' },
          ],
        },
        'l3-decisao': {
          tag: 'IF and ELSE',
          title: 'Everyday branching choices',
          text: 'Programs constantly make decisions by testing whether a statement is true or false.',
          items: [
            { label: 'IF it is raining', text: 'Bring an umbrella before heading out' },
            { label: 'ELSE', text: 'Bring only sunglasses or a cap' },
            { label: 'IF battery < 15%', text: 'Show low-battery warning' },
          ],
          tip: 'Only ONE path (IF or ELSE) runs on each check.',
        },
        'l3-quiz': {
          tag: 'Mini-challenge',
          title: 'Which path does the robot pick?',
          quiz: {
            question: 'Rule: IF grade >= 7 → "Passed", ELSE → "Review lesson". With grade = 6, what prints?',
            options: [
              { id: 'a', label: '"Passed"' },
              { id: 'b', label: '"Review lesson"' },
              { id: 'c', label: 'Both messages appear together' },
            ],
            explanation: 'Since 6 is not greater than or equal to 7, IF evaluates false and execution moves to ELSE.',
          },
        },
        'l3-resumo': {
          title: 'Today you practiced decisions',
          items: [
            { label: 'IF', text: 'runs when the condition is true' },
            { label: 'ELSE', text: 'handles the fallback when false' },
            { label: 'Comparisons', text: 'greater, smaller, or equal guide decisions' },
          ],
        },
        'l4-tipos': {
          tag: 'Loops',
          title: 'Two ways to repeat tasks',
          text: 'Instead of copying the same line 50 times, we pick a loop suited to the problem.',
          items: [
            { label: 'Repeat 5 times', text: 'When we already know the exact count (e.g., 5 track laps)' },
            { label: 'Repeat WHILE', text: 'When repetition depends on an ongoing check (e.g., rinse while soapy)' },
            { label: 'Stop condition', text: 'Always ensure the condition eventually turns false!' },
          ],
          tip: 'In real code, “for N times” becomes a for loop and “while” becomes a while loop.',
        },
        'l4-quiz': {
          tag: 'Mini-challenge',
          title: 'Pick the best loop',
          quiz: {
            question: 'When does “Repeat WHILE” make much more sense than a fixed count?',
            options: [
              { id: 'a', label: 'Printing weekday names 1 through 7' },
              { id: 'b', label: 'Rendering 3 fixed navigation buttons' },
              { id: 'c', label: 'Asking for a password until the user succeeds or cancels' },
            ],
            explanation: 'We cannot know upfront how many attempts the user will take, so a condition controls stopping.',
          },
        },
        'l4-resumo': {
          title: 'Effortless repetition',
          items: [
            { label: 'Fixed count', text: 'best when iteration count is known upfront' },
            { label: 'WHILE', text: 'best when stopping depends on an event' },
            { label: 'Safety', text: 'every loop needs a clear exit condition' },
          ],
        },
        'l5-blocos': {
          tag: 'Organization',
          title: 'Breaking big problems into blocks',
          text: 'A full application looks huge, yet inside it is built from focused blocks doing one job each.',
          items: [
            { label: 'Block Calculate Shipping', text: 'Computes delivery fee by ZIP code' },
            { label: 'Block Confirm Order', text: 'Validates items and finalizes checkout' },
            { label: 'In Python', text: 'These blocks get dedicated names (functions and modules)' },
          ],
          tip: 'Splitting into smaller pieces makes every bug far easier to spot and fix.',
        },
        'l5-quiz': {
          tag: 'Mini-challenge',
          title: 'Modular thinking in practice',
          quiz: {
            question: 'If an app uses the same discount rule across 5 screens, why extract it into one block?',
            options: [
              { id: 'a', label: 'The computer switches automatically to dark mode' },
              { id: 'b', label: 'You reuse the block and update the rule in one single place' },
              { id: 'c', label: 'Testing the app is no longer needed' },
            ],
            explanation: 'Isolating shared logic eliminates duplicate code and keeps updates clean and safe.',
          },
        },
        'l5-resumo': {
          title: 'Logic complete! Ready for code',
          items: [
            { label: 'Decomposition', text: 'large problems turn into small clear blocks' },
            { label: 'Reuse', text: 'one block serves many places cleanly' },
            { label: 'Bridge built', text: 'you now master variables, IF/ELSE, and loops for Python!' },
          ],
        },
        'w1-tags': {
          tag: 'HTML Basics',
          title: 'How HTML tags work',
          text: 'HTML gives structure and meaning to page content using tags wrapped in < and >.',
          items: [
            { label: '<h1>Title</h1>', text: 'Main page heading' },
            { label: '<h2> / <h3>', text: 'Subheadings for sections' },
            { label: '<p>Paragraph</p>', text: 'Body text paragraphs' },
            { label: '<strong>Emphasis</strong>', text: 'Highlights important words cleanly' },
          ],
          tip: 'Almost every opening <tag> needs a matching closing </tag>.',
        },
        'w1-esqueleto': {
          tag: 'First page',
          title: 'Your first introduction card',
          tip: 'Click the button below to launch Web Mode and edit HTML with live preview!',
        },
        'w1-resumo': {
          title: 'Skeleton ready',
          items: [
            { label: '<h1>–<h3>', text: 'define clear heading hierarchy' },
            { label: '<p>', text: 'splits text into readable paragraphs' },
            { label: '<strong>', text: 'highlights key terms visually and semantically' },
          ],
        },
        'w2-atributos': {
          tag: 'Attributes',
          title: 'Configuring tags with attributes',
          text: 'Attributes add extra settings inside an opening tag, such as image paths or link targets.',
          items: [
            { label: 'src and alt', text: '<img src="..." alt="Photo description">' },
            { label: 'href', text: '<a href="#contact">Go to contact</a>' },
            { label: '<ul> + <li>', text: 'Unordered list with one <li> per bullet item' },
          ],
          tip: 'Always write meaningful alt="..." descriptions for screen readers and fallback text.',
        },
        'w2-exemplo': {
          tag: 'Practice',
          title: 'Profile with avatar, list, and link',
          tip: 'This snippet uses an embedded inline SVG image so it works 100% offline.',
        },
        'w2-resumo': {
          title: 'Richer content',
          items: [
            { label: '<img>', text: 'displays images with accessible alt text' },
            { label: '<a href>', text: 'connects sections or external pages' },
            { label: '<ul> and <li>', text: 'structure bullet lists clearly' },
          ],
        },
        'w3-semantica': {
          tag: 'Semantics',
          title: 'Everything in its right place',
          text: 'Semantic tags help screen readers, search engines, and teammates understand your layout.',
          items: [
            { label: '<header>', text: 'Logo, site name, and top intro' },
            { label: '<main>', text: 'Unique core content of the page' },
            { label: '<section> & <div>', text: '<section> groups topics; <div> helps visual layout' },
            { label: '<footer>', text: 'Credits, city, and final contact links' },
          ],
          tip: 'Think of a house: header is the facade, main holds the rooms, and footer is the backyard.',
        },
        'w3-codigo': {
          tag: 'Structure',
          title: 'Complete semantic skeleton',
          tip: 'Try editing text inside <header> and <footer> in Web Mode.',
        },
        'w3-resumo': {
          title: 'Tidy page structure',
          items: [
            { label: '<header> & <footer>', text: 'frame top and bottom landmarks' },
            { label: '<main>', text: 'wraps primary content' },
            { label: '<section> / <div>', text: 'organize topics and visual containers' },
          ],
        },
        'w4-css': {
          tag: 'Core CSS',
          title: 'HTML is the bones, CSS is the style',
          text: 'In CSS we pick ONE selector and declare the visual rules it should apply.',
          items: [
            { label: 'Tag selector', text: 'p { color: #334155; } targets every <p>' },
            { label: '.class selector', text: 'class="destaque" in HTML matches .destaque { ... }' },
            { label: 'Hex colors', text: '#131B3A (navy) and #FACC15 (sunshine yellow)' },
          ],
          tip: 'Remember the leading dot for CSS class selectors: .destaque!',
        },
        'w4-pratica': {
          tag: 'Colors & Fonts',
          title: 'Applying classes and colors',
          tip: 'Change background inside .aviso to #5EEAD4 in the CSS editor and watch it update live.',
        },
        'w4-resumo': {
          title: 'First styles applied',
          items: [
            { label: 'Tag selector', text: 'styles all elements of one type' },
            { label: '.class selector', text: 'targets specific marked elements cleanly' },
            { label: 'color / background', text: 'shape contrast and visual identity' },
          ],
        },
        'w5-boxmodel': {
          tag: 'Box Model',
          title: 'Everything on the web is a box',
          text: 'Great design relies on thoughtful spacing. Every CSS box has inner and outer space:',
          items: [
            { label: 'padding', text: 'Space between text and border (inside)' },
            { label: 'margin', text: 'Distance to neighboring boxes (outside)' },
            { label: 'border + radius', text: 'Outline stroke and smooth rounded corners' },
          ],
          tip: 'Simple rule: feels cramped inside? Increase padding. Cards touching each other? Increase margin.',
        },
        'w5-card': {
          tag: 'Styled card',
          title: 'Building a card with breathing room',
          tip: 'Try setting border-radius to 0px or 28px in Web Mode to feel the contrast.',
        },
        'w5-resumo': {
          title: 'Clean spacing mastered',
          items: [
            { label: 'padding', text: 'adds comfortable inner breathing room' },
            { label: 'margin', text: 'keeps elements clearly separated' },
            { label: 'border-radius', text: 'softens card and button corners' },
          ],
        },
        'w6-flex': {
          tag: 'Flexbox',
          title: 'Parent guides, children align',
          text: 'By default blocks stack vertically. Adding display: flex on the parent lines up children neatly.',
          items: [
            { label: 'justify-content', text: 'center, space-between, or flex-start' },
            { label: 'align-items', text: 'center aligns children vertically' },
            { label: 'gap: 16px', text: 'Clean spacing between children without hacks' },
          ],
          tip: 'Remember: display: flex belongs on the parent wrapper around your items.',
        },
        'w6-codigo': {
          tag: 'Flex in action',
          title: 'Top bar and row of cards',
          tip: 'Try changing space-between to center in .topo!',
        },
        'w6-resumo': {
          title: 'Layout unlocked',
          items: [
            { label: 'display: flex', text: 'aligns child elements horizontally' },
            { label: 'justify-content / align-items', text: 'control horizontal and vertical alignment' },
            { label: 'gap', text: 'creates clean consistent spacing' },
          ],
        },
        'w7-interacao': {
          tag: 'Finishing touch',
          title: 'Small touches that elevate a page',
          text: 'Subtle shadows and hover feedback make buttons and cards feel responsive and inviting.',
          items: [
            { label: 'inline-block', text: 'Lets <a> links accept full padding nicely' },
            { label: 'box-shadow', text: '0 8px 20px rgba(...) adds natural depth' },
            { label: ':hover', text: 'Changes color or lifts 2px under cursor' },
          ],
          tip: 'Use display: inline-block on link buttons so padding works on all four sides.',
        },
        'w7-exemplo': {
          tag: 'Button + Shadow',
          title: 'Card with shadow and animated button',
          tip: 'Hover over the navy button in the live preview pane!',
        },
        'w7-resumo': {
          title: 'Polished UI',
          items: [
            { label: 'box-shadow', text: 'separates cards from the background' },
            { label: ':hover', text: 'provides instant cursor feedback' },
            { label: 'Button links', text: 'highlight key contact and action CTAs' },
          ],
        },
        'w8-responsivo': {
          tag: 'Responsiveness',
          title: 'Three rules for mobile-friendly pages',
          text: 'More than half of web visits happen on phones. Avoiding horizontal scroll is essential!',
          items: [
            { label: 'max-width: 960px', text: 'Caps desktop width without locking small screens' },
            { label: 'flex-wrap: wrap', text: 'Lets cards wrap gracefully onto new rows' },
            { label: '@media (max-width: 600px)', text: 'Applies fine-tuned tweaks on narrow screens' },
          ],
          tip: 'With flex-wrap: wrap + flex: 1 1 220px cards adapt almost automatically!',
        },
        'w8-projeto-vitrine': {
          tag: 'Capstone Project · HTML & CSS',
          title: 'Capstone Project: Complete Showcase Page',
          items: [
            { label: 'Header', text: 'Brand title and main message' },
            { label: '3 featured cards', text: 'Embedded SVG artwork, title, and description' },
            { label: 'Download .html', text: 'Download your finished site in Web Mode!' },
          ],
          buttonLabel: '🌐 Open Project in Web Mode',
          tip: 'Customize the copy with your own ideas and click “Download .html” in Web Mode to keep it!',
        },
        'w8-resumo': {
          title: 'HTML & CSS track complete!',
          items: [
            { label: 'Semantic HTML', text: 'headings, images, links, and sections' },
            { label: 'CSS & Box Model', text: 'colors, fonts, padding, and borders' },
            { label: 'Flexbox + @media', text: 'great layouts on desktop and phone' },
          ],
        },
      },
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
