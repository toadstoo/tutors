function TutorAvatar({ tutor, size = 'medium', photoUrl = '' }) {
  return (
    <div
      className={`tutor-avatar avatar-${tutor.color} avatar-${size}${photoUrl ? ' has-photo' : ''}`}
      role="img"
      aria-label={`Аватар преподавателя: ${tutor.name}`}
    >
      {photoUrl ? <img src={photoUrl} alt="" /> : <><span>{tutor.initials}</span><span className="avatar-sparkle" aria-hidden="true">✦</span></>}
    </div>
  )
}

export default TutorAvatar
