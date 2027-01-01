/** The pages of the guide, in reading order. The texts are in `src/pages/guide/`. */
export interface GuidePage {
  /** The last part of the address: /guide/<slug>. */
  slug: string
  title: string
  about: string
  part: 'User guide' | 'Reference'
}

export const GUIDE_PAGES: GuidePage[] = [
  {
    slug: 'before-you-start',
    title: 'Before you start',
    about: 'What you need: a computer, an account and data of your basin.',
    part: 'User guide',
  },
  {
    slug: 'install',
    title: 'Install the model',
    about: 'Put the model and the map tool on your computer, and test them.',
    part: 'User guide',
  },
  {
    slug: 'connect',
    title: 'Connect your computer',
    about: 'Link your computer to this website, so that you can start runs here.',
    part: 'User guide',
  },
  {
    slug: 'your-data',
    title: 'Collect your data',
    about: 'Which maps and series the model needs, and the form they must have.',
    part: 'User guide',
  },
  {
    slug: 'prepare',
    title: 'Prepare your basin',
    about: 'Turn your data into a folder that the model can run.',
    part: 'User guide',
  },
  {
    slug: 'first-run',
    title: 'Check and run the model',
    about: 'Check the input, run the model once and read the result.',
    part: 'User guide',
  },
  {
    slug: 'calibrate',
    title: 'Set up a calibration',
    about: 'The seven steps of the calibration page, and how to choose in each one.',
    part: 'User guide',
  },
  {
    slug: 'results',
    title: 'Follow and judge a calibration',
    about: 'What you see while it runs, how good the result is, and how to use it.',
    part: 'User guide',
  },
  {
    slug: 'flood-map',
    title: 'Make a flood map',
    about: 'Let the river flow of WetSpa go over the land with the flood model SFINCS.',
    part: 'User guide',
  },
  {
    slug: 'scenarios',
    title: 'Save projects and scenarios',
    about: 'Keep the runs of a study together, change them, and upload river flow.',
    part: 'User guide',
  },
  {
    slug: 'experiments',
    title: 'Study a change of land or climate',
    about: 'Compare the floods of one model with another land cover or another weather.',
    part: 'User guide',
  },
  {
    slug: 'problems',
    title: 'When something goes wrong',
    about: 'Messages you can meet, what they mean and what to do.',
    part: 'User guide',
  },
  {
    slug: 'model',
    title: 'How the model works',
    about: 'The processes in a grid cell, groundwater, routing and the two variants.',
    part: 'Reference',
  },
  {
    slug: 'parameters',
    title: 'Parameters',
    about: 'Every global parameter with its meaning, first value and range.',
    part: 'Reference',
  },
  {
    slug: 'scores',
    title: 'Scores, objectives and methods',
    about: 'How the fit is measured, and what a search can minimise.',
    part: 'Reference',
  },
  {
    slug: 'files',
    title: 'Files and settings',
    about: 'maps.toml, wetspa.json, the grids, the tables and the output.',
    part: 'Reference',
  },
  {
    slug: 'commands',
    title: 'Commands',
    about: 'All commands of the three programs, also those for advanced calibration.',
    part: 'Reference',
  },
  {
    slug: 'privacy',
    title: 'Privacy and roles',
    about: 'What stays on your computer, what is sent, and who can see it.',
    part: 'Reference',
  },
  {
    slug: 'limits',
    title: 'What RFFM cannot do yet',
    about: 'Steps that are missing today or that you do by hand.',
    part: 'Reference',
  },
  {
    slug: 'glossary',
    title: 'Glossary',
    about: 'Short explanations of the words in this guide.',
    part: 'Reference',
  },
]
