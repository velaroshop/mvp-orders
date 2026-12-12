/** Mobile numbers (07xxxxxxxx) are shown as 07xx xxx xxx; anything else (landlines, foreign numbers) stays as stored */
export const displayPhone = (phone: string) => (/^07\d{8}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}` : phone);
