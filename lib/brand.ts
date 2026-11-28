export const BRAND_NAME = "ĐĨNH LÊ BADMINTON"

/** Keep stored branch names intact while displaying the current brand. */
export function displayBranchName(name: string): string {
  return name.replace(/^BadmintonHub(?=\s|$)/i, BRAND_NAME)
}
