import 'dotenv/config'
import { v2 as cloudinary } from 'cloudinary'

// authenticated = bina signature ke koi file nahi khol sakta
const options = { resource_type: 'raw', type: 'authenticated' } as const

export function uploadFile(buffer: Buffer, publicId: string) {
  return new Promise<void>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ ...options, public_id: publicId }, (err) =>
        err ? reject(err) : resolve(),
      )
      .end(buffer)
  })
}

export function deleteFile(publicId: string) {
  return cloudinary.uploader.destroy(publicId, { ...options, invalidate: true })
}

export function downloadUrl(publicId: string) {
  return cloudinary.utils.private_download_url(publicId, '', {
    ...options,
    expires_at: Math.floor(Date.now() / 1000) + 5 * 60, // 5 minute
    attachment: true,
  })
}