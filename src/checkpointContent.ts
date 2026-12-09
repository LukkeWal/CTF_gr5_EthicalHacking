import type { ContentBlock } from './types'
import { getSafeMediaUrl } from './utils'

export function populateCheckpointContent(contentBlocks: ContentBlock[]) {
  const contentElement = document.querySelector<HTMLDivElement>('#checkpoint-content')

  if (!contentElement) {
    return
  }

  contentElement.replaceChildren()

  for (const block of contentBlocks) {
    const blockElement = document.createElement('section')
    blockElement.className = 'checkpoint-block'

    if (block.blockType === 'text') {
      const paragraph = document.createElement('p')
      appendFormattedText(paragraph, block.textContent ?? '')
      blockElement.append(paragraph)
      contentElement.append(blockElement)
      continue
    }

    const mediaUrl = getSafeMediaUrl(block.mediaUrl)

    if (!mediaUrl) {
      const warning = document.createElement('p')
      warning.textContent = 'This media item has an invalid URL.'
      blockElement.append(warning)
      contentElement.append(blockElement)
      continue
    }

    if (block.blockType === 'image') {
      const image = document.createElement('img')
      image.className = 'checkpoint-media'
      image.src = mediaUrl
      image.alt = block.caption ?? 'Checkpoint image'
      blockElement.append(image)
    }

    if (block.blockType === 'audio') {
      const audio = document.createElement('audio')
      audio.className = 'checkpoint-media'
      audio.controls = true
      audio.src = mediaUrl
      blockElement.append(audio)
    }

    if (block.blockType === 'video') {
      const video = document.createElement('video')
      video.className = 'checkpoint-media'
      video.controls = true
      video.src = mediaUrl
      blockElement.append(video)
    }

    if (block.caption) {
      const caption = document.createElement('p')
      caption.className = 'checkpoint-caption'
      caption.textContent = block.caption
      blockElement.append(caption)
    }

    contentElement.append(blockElement)
  }
}

function appendFormattedText(container: HTMLElement, text: string) {
  const markdownLinkPattern = /\[([^\]]+)\]\((https?:\/\/[^\s]+)\)/g
  let lastIndex = 0
  let match = markdownLinkPattern.exec(text)

  while (match) {
    const [fullMatch, label, url] = match

    if (match.index > lastIndex) {
      container.append(document.createTextNode(text.slice(lastIndex, match.index)))
    }

    const safeUrl = getSafeMediaUrl(url)

    if (safeUrl) {
      const link = document.createElement('a')
      link.href = safeUrl
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = label
      container.append(link)
    } else {
      container.append(document.createTextNode(fullMatch))
    }

    lastIndex = match.index + fullMatch.length
    match = markdownLinkPattern.exec(text)
  }

  if (lastIndex < text.length) {
    container.append(document.createTextNode(text.slice(lastIndex)))
  }
}
