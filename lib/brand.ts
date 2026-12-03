export const BRAND_NAME = "ĐĨNH LÊ BADMINTON"
export const ZALO_PHONE = "0394183163"
export const ZALO_URL = `https://zalo.me/${ZALO_PHONE}`

/** Keep stored branch names intact while displaying the current brand. */
export function displayBranchName(name: string): string {
  return name.replace(/^BadmintonHub(?=\s|$)/i, BRAND_NAME)
}
