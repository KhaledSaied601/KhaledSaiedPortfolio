// ─────────────────────────────────────────────────────────────────────────────
//  ALL OF THE SITE'S TEXT LIVES HERE.
//  Edit the words, links and image captions in this file; the 3D world and the
//  pages update automatically. Station order = the order of the walk.
// ─────────────────────────────────────────────────────────────────────────────
import { IMG } from './images'

export const PROFILE = {
  name: 'Khaled Saied',
  role: 'BIM Coordinator and Computational Engineer',
  intro:
    'I focus on coordination, workflow automation, and better collaboration across disciplines.',
  about: [
    'I am a rising senior BIM engineer, determined to make the whole engineering operation run in a slick, efficient way by enhancing engineering with multiple technologies.',
    'I graduated in Civil Engineering from Ain Shams University in 2020, then served three years as a military officer, where I dedicated myself to advancing my skills in Building Information Modeling.',
    'After my service I became a BIM Coordinator on large-scale projects, which gave me extensive practical expertise. Committed to continuous learning, I went on to study BIM development and programming languages. This portfolio showcases those skills.',
  ],
  timeline: [
    { when: '2020', title: 'Civil Engineering', detail: 'Ain Shams University' },
    { when: '3 years', title: 'Military officer', detail: 'Advancing my BIM skills' },
    { when: 'Then', title: 'BIM Coordinator', detail: 'Large-scale projects' },
    { when: 'Now', title: 'BIM development', detail: 'Programming and automation' },
  ],
  // Put your CV at public/cv.pdf and set cv: 'cv.pdf' to show a "Download CV" button. Leave '' to hide it.
  cv: '',
  links: {
    linkedin: 'https://www.linkedin.com/in/khaled-saed-09a1a0260/',
    github: 'https://github.com/KhaledSaied601?tab=repositories',
    email: 'ksaed110@gmail.com',
  },
}

// Visit tracking is OFF by default. Pick a provider and fill in `site` to switch it on.
//   'plausible'   -> site: 'yourdomain.com'
//   'goatcounter' -> site: 'yourcode'   (yourcode.goatcounter.com)
// Both are cookie-free. Mention it in your privacy note if you add one.
export const ANALYTICS = { provider: 'none', site: '' }

// The three projects shown in the "Quick tour" for visitors in a hurry (edit to taste).
export const QUICK_TOUR = ['airport', 'titan', 'qiddiya']

export const WEB_PROJECTS = [
  { id: 'galaxy', title: 'Three.js web galaxy', url: 'https://khaledsaied601.github.io/Galaxy/', image: IMG.webGalaxy, text: 'A procedural galaxy built with Three.js.', tech: 'Three.js' },
  { id: 'house', title: 'Three.js haunted house', url: 'https://khaledsaied601.github.io/Hunted-House/', image: IMG.webHouse, text: 'A haunted house scene built with Three.js.', tech: 'Three.js' },
  { id: 'shop', title: 'React e-commerce app', url: 'https://khaledsaied601.github.io/Ecommerce', image: IMG.webShop, text: 'An e-commerce app built with React.', tech: 'React' },
]

// The walk is split into zones, like zones on a site plan. Every station belongs to one zone (zone: 'B')
// and may name a sub-group in `chapter` (e.g. Coordination / Freelance). Zone letters give each station
// a grid-style reference: B1, B2 … (see stationRef below).
export const ZONES = [
  { id: 'A', title: 'Welcome', color: '#a78bfa' },
  { id: 'B', title: 'Projects', color: '#ff8a3d' },
  { id: 'C', title: 'Computational design', color: '#3ddc97' }, // includes Interoperability (drawings, geometry)
  { id: 'D', title: 'Coordination tools', color: '#ffd23f' },
  { id: 'E', title: 'Web and contact', color: '#eef0f8' },
]

// One entry per stop on the walk. `project` links a stop to a case study below.
// side = which side the text sheet sits on (the 3D subject moves to the other side). Keep it alternating.
// guide = what the site-guide avatar says at that stop (leave it out and the guide is not shown there).
export const STATIONS = [
  {
    id: 'hero', zone: 'A', chapter: 'Welcome', side: 'left',
    title: PROFILE.name, subtitle: PROFILE.role, text: PROFILE.intro,
  },
  {
    id: 'about', zone: 'A', chapter: 'About', side: 'right',
    guide: 'I will walk you around. Open the site plan to jump ahead.',
    title: 'About me', text: PROFILE.about[0], paras: PROFILE.about,
  },
  {
    id: 'exit10', zone: 'B', chapter: 'Coordination', side: 'left', project: 'exit10',
    title: 'Saudi Entertainment Ventures Exit 10',
    text: 'LOD 500 sheets in Revit from CAD as-builts, with Tekla models converted to Revit and every parameter intact. Over 30 sheets across the cinema, bridges, skylight and more.',
  },
  {
    id: 'marina', zone: 'B', chapter: 'Coordination', side: 'right', project: 'marina',
    title: 'Red Sea Amaala Marina Precinct',
    text: 'Detailed Tekla models routed through IFC and NWC, coordinated with every discipline, with clash reports and issues raised for resolution. I also built a Navisworks add-in to group the flood of clash results.',
  },
  {
    id: 'airport', zone: 'B', chapter: 'Coordination', side: 'left', project: 'airport',
    title: 'Red Sea Airport',
    text: 'My first Task Information Delivery Plan, central models for every discipline, C# automation for family naming and openings, and architectural families taken from LOD 300 to LOD 400.',
  },
  {
    id: 'qiddiya', zone: 'B', chapter: 'Freelance', side: 'right', project: 'qiddiya',
    guide: '15,000+ façade beams, modeled in two days.',
    title: 'Qiddiya Solid Waste Transfer Hub',
    text: 'The client needed over 15,000 structural beams for the façade in less than a week. I automated it in Grasshopper and finished the whole model in two days.',
  },
  {
    id: 'zood', zone: 'B', chapter: 'Freelance', side: 'left', project: 'zood',
    title: 'Zood Towers',
    text: 'From detailed design to issue for construction at LOD 300: Rhino geometry brought into Revit, CAD linked, and the interiors of four towers modeled.',
  },
  {
    id: 'cma', zone: 'B', chapter: 'Freelance', side: 'right', project: 'cma',
    guide: 'The orange steel is what I modeled: it holds the façade.',
    title: 'Capital Markets Authority Tower, Kuwait',
    text: 'The steel structure that holds the façade of a tapering tower: support frames, brackets, plates and bolts following the curved façade from the flared base to the crown, modeled parametrically in Revit from Grasshopper.',
  },
  {
    id: 'drawings', zone: 'C', chapter: 'Interoperability: Drawings', side: 'left', project: 'drawings',
    guide: 'This script saves 4 to 6 hours on every drawing.',
    title: 'Tekla drawings to Revit drawings',
    text: 'Not just geometry: my Grasshopper script reads the drawing itself from Tekla and rebuilds it in Revit automatically, with sheets, views, dimensions, text, tags and weld marks. It saves 4 to 6 hours per drawing.',
  },
  {
    id: 'titan', zone: 'C', chapter: 'Interoperability: Geometry', side: 'right', project: 'titan',
    title: 'TitanTurtle',
    text: 'A Grasshopper package written in C# that integrates all of Revit’s steel functionality.',
  },
  {
    id: 'grasshopper', zone: 'C', chapter: 'Grasshopper scripts', side: 'left', project: 'grasshopper',
    title: 'Grasshopper scripts',
    demo: 'Try it: move your cursor (or drag a finger) across the façade.',
    text: 'Geometry exchange between Grasshopper, Tekla and Revit, structural analysis and optimization with Karamba3D and Galapagos, form-finding with Kangaroo, and an attractor-based façade study.',
  },
  {
    id: 'navis', zone: 'D', chapter: 'Clash coordination', side: 'right', project: 'navis',
    guide: 'Press “Group the clashes” and watch.',
    title: 'Navisworks add-in',
    text: 'Built with C# and the Navisworks API in one month to group clash results by any condition on element properties, plus several other features.',
  },
  {
    id: 'web', zone: 'E', chapter: 'Web projects', side: 'left',
    title: 'Web projects',
    text: 'Experiments in Three.js and React. Each sphere opens the live project in a new tab.',
  },
  {
    id: 'contact', zone: 'E', chapter: 'Contact', side: 'right',
    guide: 'Thanks for walking the site! My links are right here.',
    title: 'Let’s keep in touch',
    text: 'Send me a message on LinkedIn or by email.',
  },
]

// The Classic page opens with a steel building that develops from LOD 100 to LOD 500 as you scroll.
// Each level is tied to a project that worked at that stage. The first step shows the name and role instead.
export const LOD_STORY = [
  { lod: 100, title: PROFILE.name, text: PROFILE.intro },
  { lod: 200, title: 'Set it out', text: 'A grid, then generic members. On Qiddiya, a Grasshopper script set out more than 15,000 façade beams this way.', project: 'qiddiya', cta: 'Qiddiya Transfer Hub' },
  { lod: 300, title: 'Make it real', text: 'Real sections, decks and bracing. I took Zood Towers from detailed design to issue for construction at this level.', project: 'zood', cta: 'Zood Towers' },
  { lod: 400, title: 'Ready to fabricate', text: 'Plates, bolts and fixings. At Red Sea Airport I raised the architectural families from LOD 300 to LOD 400.', project: 'airport', cta: 'Red Sea Airport' },
  { lod: 500, title: 'As built', text: 'The model matches the building. For Exit 10 I made over 30 sheets for the LOD 500 record.', project: 'exit10', cta: 'SEV Exit 10' },
]

// What I work with, grouped by what it is for (Classic page).
export const TOOLBOX = [
  { group: 'Model', items: ['Revit', 'Tekla Structures', 'Rhino'] },
  { group: 'Compute', items: ['Grasshopper', 'Karamba3D', 'Galapagos', 'Kangaroo'] },
  { group: 'Coordinate', items: ['Navisworks', 'BIM 360'] },
  { group: 'Code', items: ['C#', 'Three.js', 'React'] },
]

// ── Case studies ────────────────────────────────────────────────────────────
// facts: 2–3 key numbers per project, shown as chips on the walk card and in the case study.
//   { v: the big value, l: the short label under it }. Use real numbers only.
const yt = (id, title) => ({ type: 'youtube', id, title })
// LinkedIn: pass the post's number (7381728369131900928), a full urn ('urn:li:share:738...'),
// or the whole src="..." address from LinkedIn's own "Embed this post" box. Use whichever works for that post.
const li = (urn, title) => ({ type: 'linkedin', urn, title })
const frag = (file) => `frag/Fam/${file}.frag`

export const PROJECTS = {
  exit10: {
    title: 'Saudi Entertainment Ventures Exit 10',
    kind: 'BIM project',
    cover: IMG.exit10Mall,
    facts: [{ v: '30+', l: 'sheets issued' }, { v: 'LOD 500', l: 'as-built' }, { v: 'Revit', l: 'from Tekla, data intact' }],
    role: 'My role involves creating LOD 500 sheets in Revit based on CAD as-built drawings, as per the client’s requirements for LOD 500 models and sheets. Our team converts the model from Tekla to Revit, ensuring all parameters are included. From this detailed model, we generate sheets and details to meet the highest level of development standards.',
    sections: [
      {
        title: 'Sheets created for LOD 500',
        subtitle: 'What I did in the project',
        text: 'I created over 30 sheets for various buildings, including the cinema, bridges, skylight and more. These sheets covered plans, sections and connection detailing, all crafted to meet the specified requirements. Below are examples.',
        gallery: [
          { src: IMG.exFP, caption: 'Framing plan sheet' },
          { src: IMG.exCD, caption: 'Connection details sheet' },
          { src: IMG.exABD, caption: 'Anchor bolts details sheet' },
          { src: IMG.exABP, caption: 'Anchor bolts plan sheet' },
          { src: IMG.exEPD, caption: 'Embedded plates details sheet' },
          { src: IMG.exEPP, caption: 'Embedded plates plan sheet' },
        ],
      },
    ],
  },
  marina: {
    title: 'Red Sea Amaala Marina Precinct',
    kind: 'BIM project',
    cover: IMG.marina,
    facts: [{ v: 'IFC → NWC', l: 'Tekla model route' }, { v: 'BIM 360', l: 'issues and reports' }, { v: 'Own add-in', l: 'clash grouping' }],
    role: 'As a BIM Coordinator, my role involves receiving detailed models from the detailing team, exporting them from Tekla to Revit in IFC format, and then to NWC format. I coordinate these models with the other disciplines to ensure consistency and accuracy, upload the coordinated models as NWF files, generate clash reports, and create issues for the respective disciplines to resolve.',
    sections: [
      {
        title: 'Coordination',
        subtitle: 'What I did in the project',
        text: 'I developed a Navisworks add-in in C# to group clashes based on any specified conditions for elements. It came from the challenge of managing and analyzing a vast number of clash results, and it lets me group any clash test by the element properties I want in just a few moments.',
        gallery: [
          { src: IMG.maFBX, caption: 'Coordinate steel elements with architectural elements' },
          { src: IMG.maSTR, caption: 'Coordinate steel elements with structural elements' },
          { src: IMG.maCT, caption: 'Create clash tests' },
          { src: IMG.maGroup, caption: 'Grouping clash results using the add-in I created' },
          { src: IMG.maGroups, caption: 'Clash result groups' },
          { src: IMG.maIssue1, caption: 'Creating issues' },
          { src: IMG.maIssue2, caption: 'Creating issues' },
          { src: IMG.maReports, caption: 'Creating reports' },
        ],
      },
    ],
  },
  airport: {
    title: 'Red Sea Airport',
    kind: 'BIM project',
    cover: IMG.apHead,
    facts: [{ v: 'LOD 400', l: 'from LOD 300, fabrication' }, { v: '12', l: 'families to LOD 400' }, { v: 'Weekly', l: 'clash tests' }],
    role: 'In my role as the BIM Coordinator, I was responsible for creating my first Task Information Delivery Plan (TIDP). I actively participated in BIM meetings with experts in the field, ensuring effective coordination and collaboration among all technical disciplines. One of the most exciting parts of the role was developing all families to Level of Development (LOD) 400: our scope advanced the BIM model from LOD 300 to LOD 400, the fabrication stage.',
    sections: [
      {
        title: 'Models',
        subtitle: 'What I did in the project',
        text: 'I developed central models for all disciplines to collaborate effectively using work sharing. I used C# code to rename all families according to our project scope and made sure all shared parameters were filled accurately. I also created structural openings in the structural models for MEP systems, and wrote C# code to automate the creation of openings in the architectural models for MEP. I developed all architectural families to LOD 400, as detailed below.',
        gallery: [
          { src: IMG.apP2, caption: 'Architectural south car parking' },
          { src: IMG.apP2S, caption: 'Structural south car parking' },
          { src: IMG.apAS, caption: 'Architectural ancillary south' },
          { src: IMG.apSE, caption: 'Architectural security check' },
          { src: IMG.apSES, caption: 'Structural security check' },
          { src: IMG.apIS, caption: 'Architectural irrigation pump station' },
          { src: IMG.apISS, caption: 'Structural irrigation pump station' },
          { src: IMG.apFG, caption: 'Architectural fuel storage' },
        ],
      },
      {
        title: 'Families to LOD 400',
        subtitle: 'Built from vendor designs',
        text: 'One of the most interesting aspects of my role was upgrading and creating families to LOD 400 according to vendor designs. Open any of them in 3D and orbit around the model.',
        families: [
          { src: IMG.fRoofHatch, caption: 'Roof hatch with fixation', model: frag('roofHatch') },
          { src: IMG.fCurtain, caption: 'Curtain wall fixation', model: frag('CurtainFixation') },
          { src: IMG.fCeiling, caption: 'Ceiling construction', model: frag('CeilingConstruction') },
          { src: IMG.fWire, caption: 'Suspension wire', model: frag('SuspensionWire') },
          { src: IMG.fTieLadder, caption: 'Tie ladder with fixation', model: frag('TieLadder') },
          { src: IMG.fRoller, caption: 'Roller shutter', model: frag('RollerShutter') },
          { src: IMG.fParapet, caption: 'Roof parapet', model: frag('RoofParapet') },
          { src: IMG.fWindow, caption: 'Window fixation', model: frag('Window') },
          { src: IMG.fDoor, caption: 'Door with fixation and accessories', model: frag('Door') },
          { src: IMG.fDoorHw, caption: 'Door hardware' },
          { src: IMG.fDoorHinge, caption: 'Door hinge' },
          { src: IMG.fNail, caption: 'Metal nail' },
        ],
      },
      {
        title: 'Clash detection',
        subtitle: 'Weekly updated clash tests',
        text: 'Every week I updated the clash tests for all disciplines and generated detailed clash reports. I then uploaded the RVT, NWC and NWD files, along with the clash reports, to BIM 360 for team access and review.',
        gallery: [
          { src: IMG.apClashTest, caption: 'Clash tests' },
          { src: IMG.apClashReport, caption: 'Clash report' },
        ],
      },
    ],
  },
  qiddiya: {
    title: 'Qiddiya Solid Waste Transfer Hub',
    kind: 'Freelance project',
    cover: IMG.qiddiya,
    facts: [{ v: '15,000+', l: 'façade beams' }, { v: '2 days', l: 'vs. 1-week deadline' }, { v: 'Live Link', l: 'Grasshopper → Tekla' }],
    role: 'In this project, the client requested modeling over 15,000 structural beams forming the façade’s structural system within less than a week. To meet this deadline I automated the process with Grasshopper, completing the entire model in just two days.',
    sections: [
      {
        title: 'Workflow',
        subtitle: 'Grasshopper with Revit, Rhino and Tekla',
        text: 'Grasshopper is well known for its integration with Revit and Tekla Structures. I extracted the façade geometry from Revit and manipulated it in Grasshopper and Rhino according to the design specifications. The workflow let me finalize the Tekla Structures model with precision and speed, so the detailing team could proceed to fabrication and connections.',
        videos: [yt('YC1UOoJjocs', 'Qiddiya façade workflow')],
      },
      {
        title: 'Discover',
        subtitle: 'To LOD 300',
        text: 'An overview of the workflow behind this project.',
        gallery: [
          { src: IMG.qArch, caption: 'Façade architectural system in Revit' },
          { src: IMG.qGeo, caption: 'I extracted the façade geometry from Revit with Grasshopper using Rhino.Inside' },
          { src: IMG.qBeams, caption: 'Then I obtained the structural system curves from the façade geometry according to the design' },
          { src: IMG.qStruct, caption: 'This let me model those curves in Tekla Structures from Grasshopper using Tekla Live Link' },
        ],
      },
    ],
  },
  zood: {
    title: 'Zood Towers',
    kind: 'Freelance project',
    cover: IMG.zood,
    facts: [{ v: '4', l: 'towers' }, { v: 'LOD 300', l: 'to IFC' }, { v: 'Rhino', l: 'geometry into Revit' }],
    role: 'In this project my role is to take the design through the Detailed Design stage until the Issue for Construction stage, at LOD 300.',
    sections: [
      {
        title: 'Workflow',
        subtitle: 'From Rhino to Revit',
        text: 'I received a Rhino model and CAD files, and needed to reach the required level of detail. I converted the Rhino model, including floors and façade systems, into Revit, linked the CAD files, and began modeling the interior elements for the four towers.',
        videos: [yt('p0dYwceVMKM', 'ZOOD workflow')],
      },
      {
        title: 'Discover',
        subtitle: 'To LOD 300',
        text: 'Some examples from the project.',
        gallery: [
          { src: IMG.zView, caption: 'Towers 3D view' },
          { src: IMG.zP1, caption: 'First tower' },
          { src: IMG.zP2, caption: 'Second tower' },
          { src: IMG.zP3, caption: 'Third tower' },
          { src: IMG.zP4, caption: 'Fourth tower' },
        ],
      },
    ],
  },
  cma: {
    title: 'Capital Markets Authority Tower, Kuwait',
    kind: 'Freelance project',
    cover: IMG.cmaCover,
    facts: [{ v: 'Façade', l: 'support steel' }, { v: 'Parametric', l: 'native Revit steel' }, { v: '1 : 25', l: 'section sheets' }],
    role: 'A freelance project on the Capital Markets Authority tower in Kuwait. I modeled the steel structure that holds the façade: the support frames, brackets, plates and bolts that follow the curved façade lines from the flared base up to the octagonal crown. Every part is controlled parametrically from Grasshopper through Rhino.Inside.Revit and my own TitanTurtle package, which is just a few lines of C#.',
    sections: [
      {
        title: 'The façade support system',
        subtitle: 'From the steel model to the section sheets',
        text: 'Ladder-type support frames run along the façade, fixed back with brackets, end plates, slotted holes and anchor bolts. The members follow the double-curved façade geometry, so every frame and bracket is set out from the façade surface instead of drawn by hand. Repeated sections through the system are then placed on sheets at 1 : 25, with grids and annotation.',
        gallery: [
          { src: IMG.cmaBrackets, caption: 'Support frames with brackets, plates and anchor bolts' },
          { src: IMG.cmaFrames, caption: 'Frames stacked floor by floor along the façade' },
          { src: IMG.cmaCurved, caption: 'The support steel following the curved façade' },
          { src: IMG.cmaCrown, caption: 'The octagonal frame at the crown' },
          { src: IMG.cmaSheet, caption: 'Documentation: façade support sections at 1 : 25' },
        ],
      },
      {
        title: 'Parametric steel in Revit',
        subtitle: 'Grasshopper, Rhino.Inside.Revit and TitanTurtle',
        text: 'Beams, cross-section rotations, cuts, connections, plates, slotted holes and bolts are all generated and controlled from one definition. Changing an input updates the native Revit steel, which means fast iterations with full control.',
        videos: [li('7426883147704913920', 'Parametric steel for the CMA tower')],
      },
    ],
  },
  drawings: {
    title: 'Tekla drawings to Revit drawings',
    kind: 'Interoperability',
    cover: IMG.t2rCover,
    roleLabel: 'Overview',
    facts: [{ v: '4–6 h', l: 'saved per drawing' }, { v: 'Automatic', l: 'Tekla → Revit' }, { v: 'Welds', l: 'dims, text, tags too' }],
    role: 'Geometry transfer between platforms is common. This goes further: my Grasshopper script extracts the drawing information from Tekla and automatically creates the Revit drawings, including sheets, views, dimensions, texts, tags and weld marks. Anyone who has set up Revit drawings knows that views, view ranges, dimensions, notes and tags can take hours, even for an experienced user. The script saves about 4 to 6 hours on every drawing.',
    sections: [
      {
        title: 'See it work',
        subtitle: 'Tekla drawing in, Revit sheet out',
        text: 'Built in Grasshopper with Tekla Live Link, Tekla Live Link Drawing and Rhino.Inside.Revit.',
        videos: [li('7468371816282234881', 'Generating Revit drawings from Tekla drawings')],
      },
    ],
  },
  grasshopper: {
    title: 'Grasshopper scripts',
    kind: 'Computational design',
    cover: IMG.grasshopper,
    roleLabel: 'Overview',
    role: 'Parametric scripts for interoperability, structural optimization, form-finding and façade design.',
    sections: [
      {
        title: 'Interoperability',
        subtitle: 'Grasshopper, Tekla and Revit',
        text: 'Interoperability is the ability to manipulate and exchange geometry between different software seamlessly. I made a Grasshopper script that creates a simple parametric model. The model transfers to Tekla Structures and then imports into Revit, so I end up with native elements in both Tekla and Revit.',
        videos: [yt('0WQ4qjjhms4', 'Grasshopper to Tekla to Revit')],
      },
      {
        title: 'Structural analysis and optimization',
        subtitle: 'Karamba3D and Galapagos',
        text: 'Using Karamba3D, I perform structural analysis and optimization for various structural elements. This is one of my scripts, analyzing and optimizing specific parameters with Galapagos for better efficiency and performance.',
        videos: [yt('J-SsrOFff_c', 'Karamba3D and Galapagos')],
      },
      {
        title: 'Form-finding',
        subtitle: 'Kangaroo',
        text: 'Using Kangaroo in a physics environment, these scripts are for form-finding. By applying specific constraints and goals, I reach the desired shapes with precision.',
        videos: [yt('ax--K2Hi8xY', 'Kangaroo form-finding'), yt('BVEnsfOdCTQ', 'Kangaroo form-finding, second study')],
      },
      {
        title: 'Façade study',
        subtitle: 'Attractor logic',
        text: 'A façade case study using attractor logic.',
        videos: [yt('joXngjbt_ro', 'Façade with attractor logic')],
      },
    ],
  },
  titan: {
    title: 'TitanTurtle',
    kind: 'Application and code',
    cover: IMG.titan,
    role: 'Creating a Grasshopper package in C# that integrates all of Revit’s steel functionality.',
    sections: [
      {
        title: 'Parameters and components',
        subtitle: 'Discover',
        text: 'The components and parameters that make up the package.',
        gallery: [{ src: IMG.titanNodes, caption: 'TitanTurtle parameters and components' }],
      },
      {
        title: 'Videos',
        subtitle: 'The package in action',
        text: 'These videos demonstrate the package’s functionality.',
        videos: [
          li('7381728369131900928', ''),
          li('7374034467268476929', ''),
          yt('nf6uyJ4g7b0', ''),
          li('7343394791411408898', ''),
          li('7353850299234627585', ''),
          yt('lgKHVAIFxU8', ''),
          li('7340708450085023744', ''),
        ],
      },
    ],
  },
  navis: {
    title: 'Navisworks add-in',
    kind: 'Application and code',
    cover: IMG.navisCover,
    facts: [{ v: '1 month', l: 'to build' }, { v: 'C#', l: 'Navisworks API' }, { v: 'Any property', l: 'group clashes by' }],
    role: 'I developed this add-in to help my team and me group clash results in clash tests based on any specified conditions. I built it with C# and the Navisworks API, and it took one month. It facilitates clash grouping and offers several other features; the video shows its full capabilities.',
    sections: [
      {
        title: 'See it work',
        subtitle: 'Demo',
        text: 'Watch the add-in group a clash test in moments.',
        videos: [yt('Zo_cN0YFDQU', 'Navisworks add-in demo')],
      },
    ],
  },
}

// Station order helpers
export const STATION_COUNT = STATIONS.length
export const zoneOf = (station) => ZONES.find((z) => z.id === station.zone) || ZONES[0]
// grid-style reference inside its zone: B1, B2 … (stations of a zone are contiguous in the walk)
export const stationRef = (i) => {
  const z = STATIONS[i].zone
  let n = 0
  for (let k = 0; k <= i; k++) if (STATIONS[k].zone === z) n++
  return `${z}${n}`
}
export const stationIndex = (id) => STATIONS.findIndex((s) => s.id === id)
export const youtubeUrl = (id) => `https://www.youtube.com/watch?v=${id}`
const liUrn = (u) => (String(u).startsWith('urn:') ? u : `urn:li:ugcPost:${u}`)
export const linkedinEmbedSrc = (u) => (String(u).startsWith('http') ? u : `https://www.linkedin.com/embed/feed/update/${liUrn(u)}?compact=1`)
export const linkedinUrl = (u) => (String(u).startsWith('http') ? String(u).replace('/embed/feed/update/', '/feed/update/').split('?')[0] : `https://www.linkedin.com/feed/update/${liUrn(u)}`)
