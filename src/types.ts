export type Coordinate = {
  lat: number
  lng: number
}

export type ContentBlock = {
  id: string
  sortOrder: number
  blockType: 'text' | 'image' | 'audio' | 'video'
  textContent: string | null
  mediaUrl: string | null
  caption: string | null
}

export type Checkpoint = Coordinate & {
  id: string
  title: string
  arrivalRadiusM: number
  contentBlocks: ContentBlock[]
}

export type RouteSummary = {
  id: string
  slug: string
  title: string
  description: string | null
  updatedAt: string
}

export type AdminRouteSummary = RouteSummary & {
  isPublished: boolean
}

export type AdminRouteInput = {
  title: string
  description: string | null
  isPublished: boolean
}

export type AdminContentBlockInput = {
  id: string
  blockType: ContentBlock['blockType']
  textContent: string | null
  mediaUrl: string | null
  caption: string | null
}

export type AdminCheckpointInput = Coordinate & {
  id: string
  title: string
  arrivalRadiusM: number
  contentBlocks: AdminContentBlockInput[]
}

export type AdminFullRoute = AdminRouteSummary & {
  checkpoints: Array<Checkpoint & { sequenceNo: number }>
}

export type AdminFullRouteInput = AdminRouteInput & {
  checkpoints: AdminCheckpointInput[]
}

export type RouteData = RouteSummary & {
  checkpoints: Checkpoint[]
}

export type AdminUser = {
  id: string
  username: string
}

export type OrsRouteResponse = {
  features?: Array<{
    properties?: { summary?: { distance?: number } }
    geometry?: {
      type?: string
      coordinates?: number[][]
    }
  }>
}
