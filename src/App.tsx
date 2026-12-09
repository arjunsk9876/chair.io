import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CommitteeLayout } from './components/Layout'
import { Backroom } from './routes/Backroom'
import { ChairWorkspace } from './routes/ChairWorkspace'
import { ConferenceHome } from './routes/ConferenceHome'
import { HelperPage } from './routes/HelperPage'
import { ProjectorPage } from './routes/ProjectorPage'
import { TechWorkspace } from './routes/TechWorkspace'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ConferenceHome />} />
        <Route path="/projector/:committeeId" element={<ProjectorPage />} />
        <Route path="/c/:committeeId" element={<CommitteeLayout />}>
          <Route index element={<Navigate to="chair" replace />} />
          <Route path="chair" element={<ChairWorkspace />} />
          <Route path="tech" element={<TechWorkspace />} />
          <Route path="backroom" element={<Backroom />} />
          <Route path="helper" element={<HelperPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
