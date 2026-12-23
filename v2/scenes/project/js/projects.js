/* The studio's work, once. The homepage (scenes/index) and the project pages (scenes/project) both read this file.
   To add a project, add one entry; to add a piece to a project, add it to that project's pieces.
     slug, name   the route (/slug) and the name set big on the homepage. The shell decides what /slug opens:
                  the project page, or, while a project has one finished piece, that piece
     pieces       in order: name, path, and open, the opener the project page draws for it:
                  'raccoons', 'initials', 'mark' (Rovner & Co), 'logo' (the project's logo file, wiped in) or an image path
     pv           what the homepage shows on hover, in turn: 'h' the woman and tower, 'i' three initials, 'r' the Rovner mark, 'c' the CRYO logo, or an image path
     logo         a white logo file in scenes/project/img, for the "next project" link
     look         'rovner' or 'plain' (black, white, the homepage's type) */
window.PROJECTS = [
  { slug: 'rovner-co', name: 'Rovner & Co', look: 'rovner', pv: ['h', 'i', 'r'], pieces: [
    { name: 'Website', path: '/rovner-co/website', open: 'raccoons' },
    { name: 'Alphabet', path: '/rovner-co/alphabet', open: 'initials' },
    { name: 'Logo', path: '/rovner-co/logo', open: 'mark' }
  ] },
  { slug: 'cryo', name: 'CRYO', look: 'plain', logo: 'cryo-logo-white.svg', pv: ['c'], pieces: [
    { name: 'Logo', path: '/cryo/logo', open: 'logo' }
  ] }
];
