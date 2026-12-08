// status tampil entri dari backend: shown | hidden | profile_hidden | account_disabled
export const ENTRY_STATE = {
  shown: ['ok', 'Tampil'],
  hidden: ['hid', 'Disembunyikan admin'],
  profile_hidden: ['hid', 'Profil disembunyikan'],
  account_disabled: ['off', 'Pemilik nonaktif'],
}
export const PROFILE_STATE = {
  shown: ['ok', 'Tampil'],
  hidden: ['hid', 'Disembunyikan admin'],
  account_disabled: ['off', 'Akun nonaktif'],
}

export const entryTitle = (e) => `${e.mountain?.name ?? 'Gunung dihapus'} · ${e.route}`
