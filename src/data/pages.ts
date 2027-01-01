/** The pages in the main menu, in its order, and what people find there. */
export interface SitePage {
  to: string
  label: string
  about: string
  /** Everyone can read it, also without an account. */
  open: boolean
}

export const SITE_PAGES: SitePage[] = [
  {
    to: '/models/rffm',
    label: 'RFFM model',
    about: 'How the model turns rain into river flow.',
    open: true,
  },
  {
    to: '/prepare',
    label: 'Prepare data',
    about: 'Turn your own maps and measurements into a basin that a model can use.',
    open: false,
  },
  {
    to: '/calibration',
    label: 'Calibration',
    about: 'How a model is fitted to measured river flow.',
    open: true,
  },
  {
    to: '/explorer',
    label: 'Results explorer',
    about: 'Look at hydrographs and scores, of a sample or of your own runs.',
    open: true,
  },
  {
    to: '/map',
    label: 'Map',
    about: 'See how deep the water stood in a sample flood.',
    open: true,
  },
  {
    to: '/scenarios',
    label: 'Scenarios',
    about: 'Save the runs of one study together, change them and compare them.',
    open: false,
  },
  {
    to: '/runs',
    label: 'Runs',
    about: 'Start a model or a calibration on your own computer, and follow it here.',
    open: false,
  },
  {
    to: '/guide',
    label: 'Guide',
    about: 'The manual: every step from your own files to a calibrated model.',
    open: true,
  },
]

/** What a page that needs access is for, so that people without it know what they would get. */
export const aboutPage = (pathname: string) =>
  SITE_PAGES.find(({ to, open }) => !open && (pathname === to || pathname.startsWith(`${to}/`)))
    ?.about
