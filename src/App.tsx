import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CommitteeLayout } from './components/Layout'
import { Backroom } from './routes/Backroom'
import { ChairDashboard } from './routes/ChairDashboard'
import { ConferenceHome } from './routes/ConferenceHome'
import { ProjectorPage } from './routes/ProjectorPage'
import { RosterPage } from './routes/RosterPage'
import { TechWorkspace } from './routes/TechWorkspace'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ConferenceHome />} />
        <Route path="/projector/:committeeId" element={<ProjectorPage />} />
        <Route path="/c/:committeeId" element={<CommitteeLayout />}>
          <Route index element={<Navigate to="chair" replace />} />
          <Route path="roster" element={<RosterPage />} />
          <Route path="chair" element={<ChairDashboard />} />
          <Route path="tech" element={<TechWorkspace />} />
          <Route path="backroom" element={<Backroom />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
