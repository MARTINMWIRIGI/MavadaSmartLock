export type TenantLanguage = 'en' | 'sw';

const STORAGE_KEY = 'mavada_tenant_language_v1';

export function getSavedTenantLanguage(): TenantLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'sw' ? 'sw' : 'en';
  } catch {
    return 'en';
  }
}

export function saveTenantLanguage(lang: TenantLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage restriction
  }
}

export interface TenantCopy {
  brandTagline: string;
  nav: {
    home: string;
    activity: string;
    visitors: string;
    access: string;
    profile: string;
  };
  header: {
    greeting: (firstName: string) => string;
    notificationsLabel: string;
    signOut: string;
    refresh: string;
    refreshing: string;
  };
  home: {
    propertyLabel: string;
    unitLabel: string;
    connectedDoor: string;
    switchDoor: string;
    statusLocked: string;
    statusUnlocked: string;
    statusInterlock: string;
    statusOffline: string;
    statusOnline: string;
    statusAttention: string;
    lastUpdated: string;
    battery: string;
    mainsPowered: string;
    simulatedNotice: string;
    unlockDoor: string;
    lockDoor: string;
    unlockingProgress: string;
    lockingProgress: string;
    waitingConfirmation: string;
    confirmUnlockTitle: (doorName: string) => string;
    confirmUnlockBody: string;
    confirmLockTitle: (doorName: string) => string;
    confirmLockBody: string;
    confirmUnlockBtn: string;
    confirmLockBtn: string;
    cancel: string;
    offlineTitle: string;
    offlineBody: string;
    interlockTitle: string;
    interlockBody: string;
    pausedAccessTitle: string;
    pausedAccessBody: string;
    noLocksTitle: string;
    noLocksBody: string;
    quickActionsTitle: string;
    quickHistory: string;
    quickHistorySub: string;
    quickVisitors: string;
    quickVisitorsSub: string;
    quickAccess: string;
    quickAccessSub: string;
    quickSupport: string;
    quickSupportSub: string;
    recentActivityTitle: string;
    seeAll: string;
    noRecentActivity: string;
    securityStatusTitle: string;
    doorStatusRow: string;
    connectionRow: string;
    alertsRow: string;
    allClear: string;
    unreadAlertsCount: (n: number) => string;
  };
  activity: {
    title: string;
    subtitle: string;
    filterAll: string;
    filterToday: string;
    filterYesterday: string;
    filterEarlier: string;
    personAll: string;
    personMe: string;
    personVisitors: string;
    emptyTitle: string;
    emptyBody: string;
    emptyFilteredBody: string;
    granted: string;
    denied: string;
    unlockedDoor: string;
    lockedDoor: string;
  };
  visitors: {
    title: string;
    subtitle: string;
    inviteButton: string;
    tabActive: (n: number) => string;
    tabAll: (n: number) => string;
    tabExpired: (n: number) => string;
    tabRevoked: (n: number) => string;
    historyTitle: string;
    historySubtitle: string;
    emptyActiveTitle: string;
    emptyActiveBody: string;
    emptyAllTitle: string;
    emptyAllBody: string;
    emptyHistoryTitle: string;
    emptyHistoryBody: string;
    pinLabel: string;
    copyPin: string;
    pinCopied: string;
    sharePass: string;
    testCheckIn: string;
    revokeAccess: string;
    confirmRevokeTitle: (name: string) => string;
    confirmRevokeBody: string;
    confirmRevokeBtn: string;
    stepOf: (step: number, total: number) => string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    durationLabel: string;
    duration2h: string;
    duration8h: string;
    duration24h: string;
    durationCustom: string;
    doorsLabel: string;
    startLabel: string;
    endLabel: string;
    nextStep: string;
    backStep: string;
    confirmIssueBtn: string;
    issuing: string;
    validPeriod: string;
    permittedDoors: string;
    statusActive: string;
    statusExpired: string;
    statusRevoked: string;
  };
  access: {
    title: string;
    subtitle: string;
    statusCardTitle: string;
    statusActive: string;
    statusSuspended: string;
    statusRevoked: string;
    statusActiveHint: string;
    statusPausedHint: string;
    methodsTitle: string;
    mobileAccessTitle: string;
    mobileAccessDesc: string;
    visitorPinTitle: string;
    visitorPinDesc: (activeCount: number) => string;
    manageVisitorsBtn: string;
    fingerprintTitle: string;
    fingerprintSupportedDesc: string;
    fingerprintUnsupportedDesc: string;
    requestFingerprintBtn: string;
    rfidTitle: string;
    rfidDesc: string;
    requestRfidBtn: string;
    doorsTitle: string;
    doorsEmpty: string;
    availableStatus: string;
    managedByEstateStatus: string;
    unavailableStatus: string;
  };
  profile: {
    title: string;
    subtitle: string;
    personalDetailsTitle: string;
    fullNameLabel: string;
    phoneLabel: string;
    emailLabel: string;
    emailReadOnlyHint: string;
    emergencyLabel: string;
    saveProfileBtn: string;
    savingProfileBtn: string;
    propertyInfoTitle: string;
    leaseLabel: string;
    householdTitle: string;
    householdDesc: string;
    addHouseholdPlaceholderName: string;
    addHouseholdPlaceholderRole: string;
    addHouseholdPlaceholderPhone: string;
    addHouseholdBtn: string;
    addingHouseholdBtn: string;
    householdEmpty: string;
    languageTitle: string;
    languageDesc: string;
    notificationsTitle: string;
    notificationsDesc: string;
    manageNotificationsBtn: string;
    helpTitle: string;
    helpDesc: string;
    openSupportBtn: string;
    securityTitle: string;
    securityDesc: string;
    privacyTitle: string;
    privacyBtn: string;
    logoutBtn: string;
    confirmLogoutTitle: string;
    confirmLogoutBody: string;
    confirmLogoutBtn: string;
  };
  states: {
    offlineBannerTitle: string;
    offlineBannerBody: string;
    sessionExpiredTitle: string;
    sessionExpiredBody: string;
    reSignIn: string;
    noNotificationsTitle: string;
    noNotificationsBody: string;
    markAllRead: string;
    markRead: string;
    done: string;
    alertsTab: string;
    preferencesTab: string;
  };
}

export const TENANT_COPY: Record<TenantLanguage, TenantCopy> = {
  en: {
    brandTagline: 'Smart Security. Simple Living.',
    nav: {
      home: 'Home',
      activity: 'Activity',
      visitors: 'Visitors',
      access: 'Access',
      profile: 'Profile',
    },
    header: {
      greeting: (name) => `Habari, ${name}!`,
      notificationsLabel: 'Notifications',
      signOut: 'Log Out',
      refresh: 'Refresh',
      refreshing: 'Checking...',
    },
    home: {
      propertyLabel: 'Residence',
      unitLabel: 'House / Unit',
      connectedDoor: 'Selected door',
      switchDoor: 'Switch door',
      statusLocked: 'Locked',
      statusUnlocked: 'Unlocked',
      statusInterlock: 'Safety Hold',
      statusOffline: 'Offline',
      statusOnline: 'Online',
      statusAttention: 'Needs check',
      lastUpdated: 'Last updated',
      battery: 'Battery',
      mainsPowered: 'Power connected',
      simulatedNotice: 'Simulated lock mode · No physical lock attached yet',
      unlockDoor: 'UNLOCK DOOR',
      lockDoor: 'LOCK DOOR',
      unlockingProgress: 'Unlocking door...',
      lockingProgress: 'Locking door...',
      waitingConfirmation: 'Waiting for door confirmation...',
      confirmUnlockTitle: (door) => `Unlock ${door}?`,
      confirmUnlockBody: 'Make sure you or someone you trust is ready at the door before opening.',
      confirmLockTitle: (door) => `Lock ${door}?`,
      confirmLockBody: 'This will secure the door right away.',
      confirmUnlockBtn: 'Yes, Unlock Door',
      confirmLockBtn: 'Yes, Lock Door',
      cancel: 'Cancel',
      offlineTitle: 'Smart lock is offline',
      offlineBody:
        'Your smart lock is not responding. Check your connection, use your backup key, or contact estate security.',
      interlockTitle: 'Safety hold is active',
      interlockBody:
        'Remote opening is paused because a safety sensor is triggered at this gate.',
      pausedAccessTitle: 'Access is currently paused',
      pausedAccessBody: 'Please contact your estate office to restore door access.',
      noLocksTitle: 'No smart lock connected yet',
      noLocksBody:
        'Your residence is registered, and locks will appear here once your estate pairs them.',
      quickActionsTitle: 'Quick Actions',
      quickHistory: 'Access History',
      quickHistorySub: 'See door entries',
      quickVisitors: 'Visitors',
      quickVisitorsSub: 'Share guest PIN',
      quickAccess: 'My Access',
      quickAccessSub: 'Keys & doors',
      quickSupport: 'Help & Support',
      quickSupportSub: 'Report an issue',
      recentActivityTitle: 'Recent Activity',
      seeAll: 'See all',
      noRecentActivity: 'No recent door activity yet.',
      securityStatusTitle: 'Security Status',
      doorStatusRow: 'Door status',
      connectionRow: 'Connection',
      alertsRow: 'Security alerts',
      allClear: 'All clear',
      unreadAlertsCount: (n) => `${n} unread alert${n === 1 ? '' : 's'}`,
    },
    activity: {
      title: 'Access History',
      subtitle: 'See who entered or checked your doors and when.',
      filterAll: 'All',
      filterToday: 'Today',
      filterYesterday: 'Yesterday',
      filterEarlier: 'Earlier',
      personAll: 'Everyone',
      personMe: 'Only me',
      personVisitors: 'Visitors',
      emptyTitle: 'No access activity yet',
      emptyBody: 'Whenever you or a visitor uses a door or gate, it will appear right here.',
      emptyFilteredBody: 'No entries were recorded for the dates you selected.',
      granted: 'Access granted',
      denied: 'Access denied',
      unlockedDoor: 'Your door was unlocked',
      lockedDoor: 'Your door was locked',
    },
    visitors: {
      title: 'Visitors',
      subtitle: 'Give guests a temporary PIN for easy entry.',
      inviteButton: 'Invite a Visitor',
      tabActive: (n) => `Active (${n})`,
      tabAll: (n) => `All (${n})`,
      tabExpired: (n) => `Expired (${n})`,
      tabRevoked: (n) => `Cancelled (${n})`,
      historyTitle: 'Visitor Entries',
      historySubtitle: 'When your guests arrive or are turned away',
      emptyActiveTitle: 'No active visitor passes',
      emptyActiveBody: 'Tap "Invite a Visitor" when expecting family, friends, or deliveries.',
      emptyAllTitle: 'No visitors invited yet',
      emptyAllBody: 'Create a simple pass with a temporary PIN whenever you expect a guest.',
      emptyHistoryTitle: 'No visitor arrivals yet',
      emptyHistoryBody: 'When a visitor checks in with their PIN, it will be recorded here.',
      pinLabel: 'Guest PIN',
      copyPin: 'Copy PIN',
      pinCopied: 'Copied!',
      sharePass: 'Share Details',
      testCheckIn: 'Record Check-In',
      revokeAccess: 'Cancel Pass',
      confirmRevokeTitle: (name) => `Cancel access for ${name}?`,
      confirmRevokeBody: 'Their PIN will stop working right away and they will not be able to enter.',
      confirmRevokeBtn: 'Yes, Cancel Pass',
      stepOf: (s, t) => `Step ${s} of ${t}`,
      step1Title: 'Who is coming to visit?',
      step2Title: 'Which doors and for how long?',
      step3Title: 'Check and create pass',
      nameLabel: 'Visitor full name',
      namePlaceholder: 'e.g. Grace Njeri',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. 0712 345 678',
      notesLabel: 'Note (optional)',
      notesPlaceholder: 'e.g. Family visit, water delivery',
      durationLabel: 'How long should access last?',
      duration2h: '2 Hours',
      duration8h: 'Today (8 hrs)',
      duration24h: '24 Hours',
      durationCustom: 'Pick exact times',
      doorsLabel: 'Allowed doors & gates',
      startLabel: 'Starts',
      endLabel: 'Ends',
      nextStep: 'Continue',
      backStep: 'Back',
      confirmIssueBtn: 'Create Visitor PIN',
      issuing: 'Creating...',
      validPeriod: 'Valid',
      permittedDoors: 'Allowed doors',
      statusActive: 'Active',
      statusExpired: 'Expired',
      statusRevoked: 'Cancelled',
    },
    access: {
      title: 'My Access',
      subtitle: 'Your ways of opening your unit doors and estate gates.',
      statusCardTitle: 'Your Residence Access',
      statusActive: 'Active',
      statusSuspended: 'Paused',
      statusRevoked: 'Disabled',
      statusActiveHint: 'You can unlock your doors and invite visitors normally.',
      statusPausedHint: 'Your access is paused. Please reach out to your estate manager.',
      methodsTitle: 'Your Access Methods',
      mobileAccessTitle: 'Mobile App Access',
      mobileAccessDesc: 'Open your assigned smart locks directly from this app.',
      visitorPinTitle: 'Guest PIN Invitations',
      visitorPinDesc: (n) =>
        `Create and manage temporary visitor PINs (${n} active pass${n === 1 ? '' : 'es'}).`,
      manageVisitorsBtn: 'Manage Visitors',
      fingerprintTitle: 'Fingerprint Access',
      fingerprintSupportedDesc:
        'Supported on your apartment lock. Fingerprints are enrolled directly at your door with your estate caretaker.',
      fingerprintUnsupportedDesc: 'Not available on your current locks.',
      requestFingerprintBtn: 'Request Fingerprint Setup',
      rfidTitle: 'Keycard / Tag (RFID)',
      rfidDesc: 'Physical keycards are issued and replaced by your estate office.',
      requestRfidBtn: 'Request Keycard',
      doorsTitle: 'Doors & Gates You Can Use',
      doorsEmpty: 'No doors are assigned to your house yet.',
      availableStatus: 'Ready to use',
      managedByEstateStatus: 'Set up via Estate Office',
      unavailableStatus: 'Not available',
    },
    profile: {
      title: 'Profile & Settings',
      subtitle: 'Manage your details, household, language, and help.',
      personalDetailsTitle: 'Personal Information',
      fullNameLabel: 'Full Name',
      phoneLabel: 'Phone Number',
      emailLabel: 'Email Address',
      emailReadOnlyHint: 'Managed by your estate office so your lease stays linked.',
      emergencyLabel: 'Emergency Contact',
      saveProfileBtn: 'Save Changes',
      savingProfileBtn: 'Saving...',
      propertyInfoTitle: 'Your Home Details',
      leaseLabel: 'Lease Period',
      householdTitle: 'Household & Domestic Staff',
      householdDesc: 'Family members or helpers staying at or supporting your home.',
      addHouseholdPlaceholderName: 'Full name',
      addHouseholdPlaceholderRole: 'e.g. Spouse, Caregiver, Domestic Staff',
      addHouseholdPlaceholderPhone: 'Phone (07...)',
      addHouseholdBtn: 'Add Person',
      addingHouseholdBtn: 'Adding...',
      householdEmpty: 'No household members or staff added yet.',
      languageTitle: 'App Language',
      languageDesc: 'Choose English or Kiswahili across the resident app.',
      notificationsTitle: 'Notifications',
      notificationsDesc: 'Choose how you receive door alerts and visitor updates.',
      manageNotificationsBtn: 'Notification Settings',
      helpTitle: 'Help & Support',
      helpDesc: 'Need lock repairs, a fingerprint setup, or estate help?',
      openSupportBtn: 'Open Help & Maintenance',
      securityTitle: 'Account Security',
      securityDesc:
        'Your session is protected. Always log out on shared devices and never share your guest PINs publicly.',
      privacyTitle: 'Privacy Policy',
      privacyBtn: 'View Privacy Notice',
      logoutBtn: 'Log Out',
      confirmLogoutTitle: 'Log out of Mavada SmartLock?',
      confirmLogoutBody: 'You can sign back in anytime using your email and password.',
      confirmLogoutBtn: 'Yes, Log Out',
    },
    states: {
      offlineBannerTitle: 'No internet connection',
      offlineBannerBody:
        'You are offline. Remote door controls need an internet connection to work.',
      sessionExpiredTitle: 'Session needs sign-in',
      sessionExpiredBody: 'Your session timed out for safety. Please sign in again to continue.',
      reSignIn: 'Sign In Again',
      noNotificationsTitle: 'No alerts right now',
      noNotificationsBody: 'Door updates, visitor arrivals, and support replies appear here.',
      markAllRead: 'Mark all read',
      markRead: 'Mark read',
      done: 'Done',
      alertsTab: 'Alerts',
      preferencesTab: 'Preferences',
    },
  },
  sw: {
    brandTagline: 'Usalama wa Kisasa. Maisha Rahisi.',
    nav: {
      home: 'Nyumbani',
      activity: 'Shughuli',
      visitors: 'Wageni',
      access: 'Ufikiaji',
      profile: 'Wasifu',
    },
    header: {
      greeting: (name) => `Habari, ${name}!`,
      notificationsLabel: 'Taarifa',
      signOut: 'Toka',
      refresh: 'Sasisha',
      refreshing: 'Inakagua...',
    },
    home: {
      propertyLabel: 'Makazi',
      unitLabel: 'Nyumba / Nambari',
      connectedDoor: 'Mlango uliochaguliwa',
      switchDoor: 'Badilisha mlango',
      statusLocked: 'Umefungwa',
      statusUnlocked: 'Umefunguliwa',
      statusInterlock: 'Kizuizi cha Usalama',
      statusOffline: 'Haupo Mtandaoni',
      statusOnline: 'Uko Mtandaoni',
      statusAttention: 'Unahitaji ukaguzi',
      lastUpdated: 'Ilisasishwa',
      battery: 'Betri',
      mainsPowered: 'Umeme umeunganishwa',
      simulatedNotice: 'Hali ya majaribio · Kifaa halisi hakijaunganishwa bado',
      unlockDoor: 'FUNGUA MLANGO',
      lockDoor: 'FUNGA MLANGO',
      unlockingProgress: 'Inafungua mlango...',
      lockingProgress: 'Inafunga mlango...',
      waitingConfirmation: 'Inasubiri uthibitisho wa mlango...',
      confirmUnlockTitle: (door) => `Fungua ${door}?`,
      confirmUnlockBody: 'Hakikisha wewe au mtu unayemwamini yuko tayari mlangoni kabla ya kufungua.',
      confirmLockTitle: (door) => `Funga ${door}?`,
      confirmLockBody: 'Hii itafunga mlango wako mara moja kwa usalama.',
      confirmUnlockBtn: 'Ndiyo, Fungua Mlango',
      confirmLockBtn: 'Ndiyo, Funga Mlango',
      cancel: 'Ghairi',
      offlineTitle: 'Kufuli haipo mtandaoni',
      offlineBody:
        'Kufuli yako haijibu. Angalia mtandao wako, tumia ufunguo wa akiba, au wasiliana na walinzi.',
      interlockTitle: 'Kizuizi cha usalama kimewashwa',
      interlockBody: 'Kufungua kwa mbali kumesitishwa kwa sababu kihisi cha usalama kimewashwa.',
      pausedAccessTitle: 'Ufikiaji umesitishwa kwa sasa',
      pausedAccessBody: 'Tafadhali wasiliana na ofisi ya makazi ili kurejesha huduma.',
      noLocksTitle: 'Hakuna kufuli iliyounganishwa bado',
      noLocksBody: 'Makazi yako yamesajiliwa; kufuli zitaonekana hapa zikishaunganishwa.',
      quickActionsTitle: 'Vitendo vya Haraka',
      quickHistory: 'Historia',
      quickHistorySub: 'Angalia matukio',
      quickVisitors: 'Wageni',
      quickVisitorsSub: 'Tuma PIN ya mgeni',
      quickAccess: 'Ufikiaji Wangu',
      quickAccessSub: 'Funguo na milango',
      quickSupport: 'Msaada',
      quickSupportSub: 'Ripoti tatizo',
      recentActivityTitle: 'Shughuli za Hivi Karibuni',
      seeAll: 'Ona zote',
      noRecentActivity: 'Hakuna shughuli mpya za mlango bado.',
      securityStatusTitle: 'Hali ya Usalama',
      doorStatusRow: 'Hali ya mlango',
      connectionRow: 'Mtandao',
      alertsRow: 'Tahadhari za usalama',
      allClear: 'Kila kitu kiko salama',
      unreadAlertsCount: (n) => `Taarifa ${n} ambazo hazijasomwa`,
    },
    activity: {
      title: 'Historia ya Ufikiaji',
      subtitle: 'Ona nani aliingia au alikagua milango yako na saa ngapi.',
      filterAll: 'Zote',
      filterToday: 'Leo',
      filterYesterday: 'Jana',
      filterEarlier: 'Zilizopita',
      personAll: 'Wote',
      personMe: 'Mimi tu',
      personVisitors: 'Wageni',
      emptyTitle: 'Hakuna historia ya mlango bado',
      emptyBody: 'Kila unapofungua au mgeni anapoingia, taarifa itaonekana hapa.',
      emptyFilteredBody: 'Hakuna matukio yaliyorekodiwa kwa siku ulizochagua.',
      granted: 'Ruhusa imetolewa',
      denied: 'Ruhusa imekataliwa',
      unlockedDoor: 'Mlango wako ulifunguliwa',
      lockedDoor: 'Mlango wako ulifungwa',
    },
    visitors: {
      title: 'Wageni',
      subtitle: 'Mpe mgeni wako namba ya siri (PIN) ya muda mfupi.',
      inviteButton: 'Alika Mgeni',
      tabActive: (n) => `Hai (${n})`,
      tabAll: (n) => `Zote (${n})`,
      tabExpired: (n) => `Zimeisha (${n})`,
      tabRevoked: (n) => `Zilizofutwa (${n})`,
      historyTitle: 'Historia ya Wageni',
      historySubtitle: 'Muda ambao wageni waliingia au walizuiliwa',
      emptyActiveTitle: 'Hakuna ruhusa za wageni zilizo hai',
      emptyActiveBody: 'Bonyeza "Alika Mgeni" unapomtarajia mgeni au mzigo.',
      emptyAllTitle: 'Bado hujaalika mgeni yeyote',
      emptyAllBody: 'Unda PIN ya muda mfupi kwa urahisi unapomtarajia mgeni.',
      emptyHistoryTitle: 'Hakuna ziara za wageni bado',
      emptyHistoryBody: 'Mgeni akitumia PIN yake langoni, itaonekana hapa.',
      pinLabel: 'PIN ya Mgeni',
      copyPin: 'Nakili PIN',
      pinCopied: 'Imenakiliwa!',
      sharePass: 'Shiriki',
      testCheckIn: 'Rekodi Kuingia',
      revokeAccess: 'Futa Ruhusa',
      confirmRevokeTitle: (name) => `Futa ruhusa ya ${name}?`,
      confirmRevokeBody: 'PIN yake itaacha kufanya kazi mara moja na hataweza kuingia.',
      confirmRevokeBtn: 'Ndiyo, Futa Ruhusa',
      stepOf: (s, t) => `Hatua ${s} kati ya ${t}`,
      step1Title: 'Nani anakuja kukutembelea?',
      step2Title: 'Milango gani na kwa muda gani?',
      step3Title: 'Kagua na unda PIN',
      nameLabel: 'Jina kamili la mgeni',
      namePlaceholder: 'mf. Grace Njeri',
      phoneLabel: 'Namba ya simu',
      phonePlaceholder: 'mf. 0712 345 678',
      notesLabel: 'Maelezo (hiari)',
      notesPlaceholder: 'mf. Mgeni wa familia, mzigo wa maji',
      durationLabel: 'Ruhusa idumu kwa muda gani?',
      duration2h: 'Saa 2',
      duration8h: 'Leo (Saa 8)',
      duration24h: 'Saa 24',
      durationCustom: 'Chagua saa kamili',
      doorsLabel: 'Milango na malango yanayoruhusiwa',
      startLabel: 'Kuanzia',
      endLabel: 'Mpaka',
      nextStep: 'Endelea',
      backStep: 'Rudi',
      confirmIssueBtn: 'Unda PIN ya Mgeni',
      issuing: 'Inaunda...',
      validPeriod: 'Muda',
      permittedDoors: 'Milango',
      statusActive: 'Hai',
      statusExpired: 'Imeisha',
      statusRevoked: 'Imefutwa',
    },
    access: {
      title: 'Ufikiaji Wangu',
      subtitle: 'Njia zako za kufungua milango ya nyumba na malango ya makazi.',
      statusCardTitle: 'Hali Yako ya Ufikiaji',
      statusActive: 'Hai',
      statusSuspended: 'Imesitishwa',
      statusRevoked: 'Imezimwa',
      statusActiveHint: 'Unaweza kufungua milango yako na kuwaalika wageni.',
      statusPausedHint: 'Ufikiaji wako umesitishwa. Tafadhali wasiliana na meneja wa makazi.',
      methodsTitle: 'Njia Zako za Kufungua',
      mobileAccessTitle: 'Ufikiaji wa Simu',
      mobileAccessDesc: 'Fungua kufuli zako zilizounganishwa moja kwa moja kupitia programu hii.',
      visitorPinTitle: 'PIN za Wageni',
      visitorPinDesc: (n) => `Unda na dhibiti PIN za muda za wageni (ruhusa ${n} zilizo hai).`,
      manageVisitorsBtn: 'Dhibiti Wageni',
      fingerprintTitle: 'Alama ya Kidole',
      fingerprintSupportedDesc:
        'Inapatikana kwenye kufuli yako. Alama za vidole husajiliwa moja kwa moja mlangoni na msimamizi.',
      fingerprintUnsupportedDesc: 'Haipatikani kwenye kufuli zako za sasa.',
      requestFingerprintBtn: 'Omba Usajili wa Kidole',
      rfidTitle: 'Kadi / Tag (RFID)',
      rfidDesc: 'Kadi za milango hutolewa na kubadilishwa na ofisi ya makazi.',
      requestRfidBtn: 'Omba Kadi',
      doorsTitle: 'Milango na Malango Yako',
      doorsEmpty: 'Hakuna milango iliyounganishwa na nyumba yako bado.',
      availableStatus: 'Tayari kutumika',
      managedByEstateStatus: 'Kupitia Ofisi ya Makazi',
      unavailableStatus: 'Haipatikani',
    },
    profile: {
      title: 'Wasifu na Mipangilio',
      subtitle: 'Hariri taarifa zako, kaya, lugha, na upate msaada.',
      personalDetailsTitle: 'Taarifa Binafsi',
      fullNameLabel: 'Jina Kamili',
      phoneLabel: 'Namba ya Simu',
      emailLabel: 'Barua Pepe',
      emailReadOnlyHint: 'Inasimamiwa na ofisi ya makazi ili mkataba wako ubaki salama.',
      emergencyLabel: 'Mtu wa Dharura',
      saveProfileBtn: 'Hifadhi Mabadiliko',
      savingProfileBtn: 'Inahifadhi...',
      propertyInfoTitle: 'Taarifa za Makazi',
      leaseLabel: 'Muda wa Mkataba',
      householdTitle: 'Kaya na Wafanyakazi wa Nyumbani',
      householdDesc: 'Wanafamilia au wasaidizi wanaoishi au kufanya kazi nyumbani kwako.',
      addHouseholdPlaceholderName: 'Jina kamili',
      addHouseholdPlaceholderRole: 'mf. Mke/Mume, Mfanyakazi wa nyumbani',
      addHouseholdPlaceholderPhone: 'Simu (07...)',
      addHouseholdBtn: 'Ongeza Mtu',
      addingHouseholdBtn: 'Inaongeza...',
      householdEmpty: 'Bado hujaongeza mwanakaya au mfanyakazi.',
      languageTitle: 'Lugha ya Programu',
      languageDesc: 'Chagua Kiingereza au Kiswahili.',
      notificationsTitle: 'Taarifa',
      notificationsDesc: 'Chagua jinsi unavyopokea taarifa za milango na wageni.',
      manageNotificationsBtn: 'Mipangilio ya Taarifa',
      helpTitle: 'Msaada na Matengenezo',
      helpDesc: 'Unahitaji matengenezo ya kufuli, usajili wa kidole, au msaada?',
      openSupportBtn: 'Fungua Kituo cha Msaada',
      securityTitle: 'Usalama wa Akaunti',
      securityDesc:
        'Akaunti yako iko salama. Toka kwenye simu zinazotumiwa na watu wengi na usisambaze PIN za wageni hadharani.',
      privacyTitle: 'Sera ya Faragha',
      privacyBtn: 'Soma Sera ya Faragha',
      logoutBtn: 'Toka',
      confirmLogoutTitle: 'Toka kwenye Mavada SmartLock?',
      confirmLogoutBody: 'Unaweza kuingia tena wakati wowote kwa barua pepe na nenosiri lako.',
      confirmLogoutBtn: 'Ndiyo, Toka',
    },
    states: {
      offlineBannerTitle: 'Hakuna mtandao wa intaneti',
      offlineBannerBody:
        'Huna intaneti sasa hivi. Kufungua mlango kwa mbali kunahitaji intaneti.',
      sessionExpiredTitle: 'Tafadhali ingia tena',
      sessionExpiredBody: 'Kipindi chako kimeisha kwa usalama. Ingia tena ili kuendelea.',
      reSignIn: 'Ingia Tena',
      noNotificationsTitle: 'Hakuna taarifa mpya',
      noNotificationsBody: 'Taarifa za mlango, wageni, na majibu ya msaada zitaonekana hapa.',
      markAllRead: 'Soma zote',
      markRead: 'Nimesoma',
      done: 'Maliza',
      alertsTab: 'Taarifa',
      preferencesTab: 'Mipangilio',
    },
  },
};

export function toFriendlyTenantError(rawMessage: string | undefined, lang: TenantLanguage): string {
  const msg = (rawMessage ?? '').toLowerCase();
  if (msg.includes('permission denied') || msg.includes('not active') || msg.includes('paused')) {
    return lang === 'sw'
      ? 'Huna ruhusa ya kufanya kitendo hiki.'
      : "You don't have permission to perform this action.";
  }
  if (msg.includes('not responding') || msg.includes('offline') || msg.includes('timeout')) {
    return lang === 'sw'
      ? 'Kufuli yako haijibu. Tafadhali angalia mtandao wako.'
      : 'Your smart lock is not responding. Check your connection.';
  }
  if (msg.includes('authentication') || msg.includes('jwt') || msg.includes('token') || msg.includes('401')) {
    return lang === 'sw'
      ? 'Hatukuweza kuthibitisha ufikiaji wako. Tafadhali jaribu tena.'
      : "We couldn't verify your access. Please try again.";
  }
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return lang === 'sw'
      ? 'Mtandao haupatikani sasa hivi. Angalia intaneti yako kisha jaribu tena.'
      : 'No internet connection right now. Please check your data or Wi-Fi.';
  }
  return (
    rawMessage ||
    (lang === 'sw'
      ? 'Kuna hitilafu imetokea. Tafadhali jaribu tena.'
      : 'Something went wrong. Please try again.')
  );
}

export function formatFriendlyActivityDescription(
  outcome: string,
  actorName: string,
  lang: TenantLanguage
): { headline: string; isDenied: boolean; isLockAction: boolean } {
  const lower = outcome.toLowerCase();
  const isDenied =
    lower.includes('denied') || lower.includes('blocked') || lower.includes('rejected');
  const isLocked = lower.includes('locked') && !lower.includes('unlocked');
  const isUnlocked = lower.includes('unlocked');

  if (isDenied) {
    return {
      headline:
        lang === 'sw'
          ? `Ruhusa imekataliwa · ${actorName}`
          : `Access denied · ${actorName}`,
      isDenied: true,
      isLockAction: false,
    };
  }
  if (isUnlocked) {
    return {
      headline:
        lang === 'sw' ? 'Mlango wako ulifunguliwa' : 'Your door was unlocked',
      isDenied: false,
      isLockAction: true,
    };
  }
  if (isLocked) {
    return {
      headline:
        lang === 'sw' ? 'Mlango wako ulifungwa' : 'Your door was locked',
      isDenied: false,
      isLockAction: true,
    };
  }
  return {
    headline:
      lang === 'sw'
        ? `Ruhusa imetolewa · ${actorName}`
        : `Access granted · ${actorName}`,
    isDenied: false,
    isLockAction: false,
  };
}
