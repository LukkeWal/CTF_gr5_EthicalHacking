import crypto from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const uploadUrlPrefix = '/media/checkpoints/uploads'
const uploadDirectory =
  process.env.MEDIA_UPLOAD_DIR ||
  path.join(projectRoot, 'public', 'media', 'checkpoints', 'uploads')
const maxUploadBytes = 25 * 1024 * 1024

export async function saveUploadedMedia(uploadInput) {
  await mkdir(uploadDirectory, { recursive: true })

  const extension = getMediaExtension(uploadInput.fileName, uploadInput.contentType)
  const fileName = `${Date.now()}-${crypto.randomUUID()}${extension}`
  const filePath = path.join(uploadDirectory, fileName)

  await writeFile(filePath, uploadInput.fileBuffer)

  return `${uploadUrlPrefix}/${fileName}`
}

export async function deleteManagedMediaFiles(mediaUrls) {
  for (const mediaUrl of mediaUrls) {
    if (!isManagedMediaUrl(mediaUrl)) {
      continue
    }

    try {
      await unlink(getManagedMediaPath(mediaUrl))
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.error(`Could not delete media file ${mediaUrl}.`, error)
      }
    }
  }
}

export function parseMediaUploadInput(value) {
  const fileName = typeof value?.fileName === 'string' ? value.fileName : ''
  const contentType = typeof value?.contentType === 'string' ? value.contentType : ''
  const data = typeof value?.data === 'string' ? value.data : ''

  if (!fileName) {
    return { error: 'Upload file name is required.' }
  }

  if (!isAllowedMediaType(contentType)) {
    return { error: 'Unsupported media type.' }
  }

  let fileBuffer

  try {
    fileBuffer = Buffer.from(data, 'base64')
  } catch {
    return { error: 'Upload data is invalid.' }
  }

  if (fileBuffer.byteLength === 0) {
    return { error: 'Upload file is empty.' }
  }

  if (fileBuffer.byteLength > maxUploadBytes) {
    return { error: 'Upload file is too large. Maximum size is 25 MB.' }
  }

  return {
    fileName,
    contentType,
    fileBuffer,
  }
}

export function isManagedMediaUrl(mediaUrl) {
  return (
    typeof mediaUrl === 'string' &&
    mediaUrl.startsWith(`${uploadUrlPrefix}/`) &&
    !mediaUrl.includes('..')
  )
}

function getManagedMediaPath(mediaUrl) {
  const relativeFileName = mediaUrl.slice(`${uploadUrlPrefix}/`.length)
  return path.join(uploadDirectory, relativeFileName)
}

function isAllowedMediaType(contentType) {
  return (
    contentType.startsWith('image/') ||
    contentType.startsWith('audio/') ||
    contentType.startsWith('video/')
  )
}

function getMediaExtension(fileName, contentType) {
  const extension = path.extname(fileName).toLowerCase()

  if (/^\.[a-z0-9]+$/.test(extension)) {
    return extension
  }

  if (contentType === 'image/jpeg') {
    return '.jpg'
  }

  if (contentType === 'image/png') {
    return '.png'
  }

  if (contentType === 'image/webp') {
    return '.webp'
  }

  if (contentType === 'audio/mpeg') {
    return '.mp3'
  }

  if (contentType === 'video/mp4') {
    return '.mp4'
  }

  return ''
}
