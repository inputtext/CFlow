import { useState } from 'react'
import LandingExperience from './components/LandingExperience'

export default function Motion() {
  const [language, setLanguage] = useState('C')
  return <LandingExperience language={language} onSelectLanguage={setLanguage}
    onLaunch={() => window.location.assign('/?language=' + encodeURIComponent(language))} />
}
