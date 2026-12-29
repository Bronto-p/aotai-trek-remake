// Distances are in fictional world units. Nothing here is a GPS coordinate.
export const LENGTH = 1746
export const KM = 87.3
export const STARTS = [0, 404, 885, 1342] as const
export const CAPACITY = 100
export const STATIONS = 24
export const POSTS = ['风灯', '避风棚', '绳索', '热茶站'] as const
export const CALLS = ['跟我来', '等等我', '这里有补给', '需要支援', '收到', '谢谢你', '一起登顶', '注意脚下'] as const
export const COATS = [0xf45b24, 0x138c9d, 0xe1af37, 0xbb3a50, 0x6378c5, 0x6b8550] as const
export const POSES = ['idle','walk','brace','climb','down','camp','wave','finish'] as const
export type Pose = typeof POSES[number]
export const stationAt = (d: number) => Math.round(d / LENGTH * (STATIONS - 1))
export const stationDistance = (i: number) => i / (STATIONS - 1) * LENGTH
export interface Motion { d: number; x: number; yaw: number; pose: Pose }
export interface Hiker extends Motion {
  id: string; name: string; coat: number; online: boolean
  wood: number; tea: number; merit: number; thanks: number
}
export interface Post { i: number; kind: number; author: string; d: number }
export type Hello =
  | { op: 'create' | 'match'; start: number; coat: number }
  | { op: 'join'; room: string; coat: number }
  | { op: 'resume'; token: string }
export type Request = Hello
  | ({ op: 'move'; seq: number } & Motion)
  | { op: 'leave' | 'drink' }
  | { op: 'build'; kind: number }
  | { op: 'call'; index: number }
  | { op: 'tea' | 'thank'; to: string }
export interface World {
  room: string; open: boolean; start: number; epoch: number
  hikers: Hiker[]; posts: Post[]
}
export type Notice =
  | ({ op: 'hello'; id: string; token: string; now: number; seq: number } & World)
  | { op: 'delta'; updated: Hiker[]; left: string[] }
  | { op: 'drank' }
  | { op: 'post'; post: Post }
  | { op: 'call'; index: number; from: string }
  | { op: 'tea'; from: string; to: string }
  | { op: 'thank'; from: string; to: string }
  | { op: 'correct'; at: Motion }
  | { op: 'error'; reason: string; fatal: boolean }
