/* Planet Me · ideas con enlace (opcional y apagado por defecto)
   Aquí pones tus enlaces. Mientras NINGUNO tenga «url», no se muestra nada en la app
   y tampoco aparece el interruptor en Ajustes.

   Cada idea:
     match: palabras que, si aparecen en el nombre, la categoría o las etiquetas de un hobby, hacen que salga esta idea
     title: lo que ve la persona (corto y sin presión de venta)
     url:   tu enlace (debe empezar por https://)
     shop:  nombre de la tienda (solo para los enlaces afiliados)
     own:   true si es de Planet Planners & Merch (no lleva la etiqueta «enlace afiliado» y sale antes)
   Se muestra como mucho una idea por hobby. Las propias tienen prioridad.
   OJO: antes de poner enlaces reales, hay que volver a añadir en privacidad.html el apartado de afiliados y el aviso de Amazon, y
   (según la ley de comercio electrónico) identificarte como titular. Mientras no haya enlaces, la app y la privacidad no los mencionan. */
window.AFILIADOS = [
  { match: ['planner', 'agenda', 'bullet', 'journal', 'diario', 'lettering'], title: 'Planners y papelería de Planet Planners & Merch', url: '', own: true },
  { match: ['colorear', 'dibujar', 'acuarela', 'pintar'], title: 'Lápices de colores y cuadernos para colorear', url: '', shop: 'Amazon' },
  { match: ['leer', 'lectura', 'libro'], title: 'Un marcapáginas o una luz de lectura', url: '', shop: 'Amazon' },
  { match: ['tejer', 'ganchillo', 'punto', 'crochet'], title: 'Lanas y agujas para empezar', url: '', shop: 'Amazon' },
  { match: ['yoga', 'estirar', 'meditar'], title: 'Esterilla de yoga cómoda', url: '', shop: 'Amazon' },
  { match: ['sudoku', 'murdoku', 'puzzle', 'logica'], title: 'Libros de pasatiempos', url: '', shop: 'Amazon' }
];
