/**
 * NeoAlarm - 코어 애플리케이션 로직
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM 요소 선택
  const digitalClock = document.getElementById('digital-clock');
  const dateDisplay = document.getElementById('date-display');
  const notiPermissionBtn = document.getElementById('noti-permission-btn');
  const nextAlarmInfo = document.getElementById('next-alarm-info');
  
  // 시계 바늘
  const hourHand = document.getElementById('hour-hand');
  const minuteHand = document.getElementById('minute-hand');
  const secondHand = document.getElementById('second-hand');

  // 입력 폼 요소
  const inputHour = document.getElementById('input-hour');
  const inputMinute = document.getElementById('input-minute');
  const inputSecond = document.getElementById('input-second');
  const inputLabel = document.getElementById('input-label');
  const inputSound = document.getElementById('input-sound');
  const addAlarmBtn = document.getElementById('add-alarm-btn');
  const weekdayBtns = document.querySelectorAll('.weekday-btn');
  
  // 알람 리스트 및 오버레이
  const alarmsList = document.getElementById('alarms-list');
  const alarmOverlay = document.getElementById('alarm-overlay');
  const modalAlarmTime = document.getElementById('modal-alarm-time');
  const modalAlarmLabel = document.getElementById('modal-alarm-label');
  const alarmSnoozeBtn = document.getElementById('alarm-snooze-btn');
  const alarmDismissBtn = document.getElementById('alarm-dismiss-btn');

  // 상태 변수
  let alarms = JSON.parse(localStorage.getItem('neo_alarms')) || [];
  let selectedDays = []; // 0=일, 1=월, ...
  let currentActiveAlarm = null; // 현재 울리고 있는 알람 객체
  let lastCheckedTime = ''; // 초 중복 체크 방지용

  // 1. 초기화 및 이벤트 리스너 등록
  initApp();

  function initApp() {
    // 시계 시작
    updateClock();
    setInterval(updateClock, 1000);

    // 알림 버튼 초기화
    updateNotificationButtonState();
    notiPermissionBtn.addEventListener('click', requestNotificationPermission);

    // 요일 선택 토글
    weekdayBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const day = parseInt(btn.dataset.day);
        if (selectedDays.includes(day)) {
          selectedDays = selectedDays.filter(d => d !== day);
          btn.classList.remove('active');
        } else {
          selectedDays.push(day);
          btn.classList.add('active');
        }
      });
    });

    // 알람 등록 버튼
    addAlarmBtn.addEventListener('click', addAlarm);

    // 알람 오버레이 버튼
    alarmDismissBtn.addEventListener('click', dismissAlarm);
    alarmSnoozeBtn.addEventListener('click', snoozeAlarm);

    // 저장된 알람 렌더링
    renderAlarms();
    updateNextAlarmSummary();

    // 시간 입력 유효성 실시간 보정
    [inputHour, inputMinute, inputSecond].forEach(input => {
      input.addEventListener('change', () => {
        let val = parseInt(input.value) || 0;
        const max = parseInt(input.max);
        const min = parseInt(input.min);
        
        if (val > max) val = max;
        if (val < min) val = min;
        
        input.value = String(val).padStart(2, '0');
      });
    });
  }

  // 2. 실시간 시계 업데이트 및 알람 대조
  function updateClock() {
    const now = new Date();
    
    // 한국 요일 텍스트 배열
    const daysKR = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    
    // 현재 시각 데이터 추출
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const date = String(now.getDate()).padStart(2, '0');
    const dayName = daysKR[now.getDay()];
    
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();

    const hoursStr = String(hours).padStart(2, '0');
    const minutesStr = String(minutes).padStart(2, '0');
    const secondsStr = String(seconds).padStart(2, '0');
    
    // 디지털 시계 렌더링
    digitalClock.textContent = `${hoursStr}:${minutesStr}:${secondsStr}`;
    dateDisplay.textContent = `${year}년 ${month}월 ${date}일 ${dayName}`;

    // 아날로그 시계 렌더링
    const hr = hours % 12;
    const hrDeg = (hr * 30) + (minutes * 0.5);
    const minDeg = (minutes * 6) + (seconds * 0.1);
    const secDeg = seconds * 6;

    hourHand.style.transform = `translateX(-50%) rotate(${hrDeg}deg)`;
    minuteHand.style.transform = `translateX(-50%) rotate(${minDeg}deg)`;
    
    // 초침이 0을 지나갈 때 뒤로 튕기는 부드러운 전환 리셋 현상 제거
    if (secDeg === 0) {
      secondHand.style.transition = 'none';
    } else {
      secondHand.style.transition = 'transform 0.05s cubic-bezier(0.8, 0.5, 0.2, 1.4)';
    }
    secondHand.style.transform = `translateX(-50%) rotate(${secDeg}deg)`;

    // 현재 초 단위 포맷 문자열 (HH:MM:SS)
    const timeKey = `${hoursStr}:${minutesStr}:${secondsStr}`;

    // 동일 초에 중복 실행되는 것을 방지
    if (timeKey !== lastCheckedTime) {
      checkAlarms(hours, minutes, seconds, now.getDay());
      lastCheckedTime = timeKey;
    }
  }

  // 3. 알람 대조 로직 (매초 실행)
  function checkAlarms(h, m, s, dayOfWeek) {
    // 이미 알람이 실행 중이면 검사 건너뜀
    if (currentActiveAlarm) return;

    alarms.forEach(alarm => {
      if (!alarm.enabled) return;

      const isSameTime = (alarm.hour === h && alarm.minute === m && alarm.second === s);
      if (!isSameTime) return;

      // 요일 반복 조건 검사
      if (alarm.repeat.length > 0) {
        if (!alarm.repeat.includes(dayOfWeek)) {
          return; // 오늘 요일이 반복 목록에 없으면 통과
        }
      }

      // 알람 트리거!
      triggerAlarm(alarm);
    });
  }

  // 4. 알람 트리거 (소리 재생, 전체화면 팝업, 윈도우 알림)
  function triggerAlarm(alarm) {
    currentActiveAlarm = alarm;

    // 1회성 알람일 경우 비활성화 처리
    if (alarm.repeat.length === 0) {
      alarm.enabled = false;
      saveAlarms();
      renderAlarms();
      updateNextAlarmSummary();
    }

    // Audio API로 알람 사운드 시작
    if (window.soundManager) {
      window.soundManager.play(alarm.sound);
    }

    // 모달 렌더링 및 노출
    const ampmText = alarm.hour >= 12 ? '오후' : '오전';
    const dispHour = alarm.hour % 12 === 0 ? 12 : alarm.hour % 12;
    const timeStr = `${ampmText} ${String(dispHour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}:${String(alarm.second).padStart(2, '0')}`;
    
    modalAlarmTime.textContent = timeStr;
    modalAlarmLabel.textContent = alarm.label || '예약된 알람 시간입니다!';
    alarmOverlay.classList.add('active');

    // 데스크톱 시스템 알림 발송
    sendDesktopNotification(alarm.label || '알람', `${timeStr}에 설정된 알람이 울립니다.`);
  }

  // 5. 알람 해제 및 스누즈
  function dismissAlarm() {
    if (window.soundManager) {
      window.soundManager.stop();
    }
    alarmOverlay.classList.remove('active');
    currentActiveAlarm = null;
  }

  function snoozeAlarm() {
    if (!currentActiveAlarm) return;

    // 현재 재생 중인 소리는 일단 멈춤
    if (window.soundManager) {
      window.soundManager.stop();
    }
    alarmOverlay.classList.remove('active');

    // 5분 뒤 스누즈 시간 계산
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);

    const snoozeHour = now.getHours();
    const snoozeMinute = now.getMinutes();
    const snoozeSecond = now.getSeconds();

    // 임시 스누즈 알람 생성 및 배열 삽입
    const snoozeAlarmObj = {
      id: Date.now(),
      hour: snoozeHour,
      minute: snoozeMinute,
      second: snoozeSecond,
      label: `[스누즈] ${currentActiveAlarm.label || '알람'}`,
      sound: currentActiveAlarm.sound,
      repeat: [], // 1회성
      enabled: true,
      isSnoozeTemp: true // 구분을 위한 임시 필드
    };

    alarms.push(snoozeAlarmObj);
    saveAlarms();
    renderAlarms();
    updateNextAlarmSummary();

    currentActiveAlarm = null;

    // 스누즈 등록 알림창 (옵션)
    alert(`알람이 5분 뒤(${String(snoozeHour).padStart(2, '0')}:${String(snoozeMinute).padStart(2, '0')})로 연장되었습니다.`);
  }

  // 6. 알람 추가
  function addAlarm() {
    const hr = parseInt(inputHour.value);
    const min = parseInt(inputMinute.value);
    const sec = parseInt(inputSecond.value);
    const label = inputLabel.value.trim() || '알람';
    const sound = inputSound.value;

    if (isNaN(hr) || hr < 0 || hr > 23 || isNaN(min) || min < 0 || min > 59 || isNaN(sec) || sec < 0 || sec > 59) {
      alert('올바른 시간을 입력해 주세요.');
      return;
    }

    const newAlarm = {
      id: Date.now(),
      hour: hr,
      minute: min,
      second: sec,
      label: label,
      sound: sound,
      repeat: [...selectedDays],
      enabled: true
    };

    alarms.push(newAlarm);
    saveAlarms();
    renderAlarms();
    updateNextAlarmSummary();

    // 폼 및 선택된 요일 초기화
    inputLabel.value = '';
    selectedDays = [];
    weekdayBtns.forEach(btn => btn.classList.remove('active'));

    // 사운드 합성기 활성화를 위한 오디오 엔진 간접 초기화
    if (window.soundManager) {
      window.soundManager.init();
    }
  }

  // 7. 알람 삭제 및 스위치 활성
  window.toggleAlarm = function(id) {
    alarms = alarms.map(alarm => {
      if (alarm.id === id) {
        alarm.enabled = !alarm.enabled;
      }
      return alarm;
    });
    saveAlarms();
    renderAlarms();
    updateNextAlarmSummary();
  };

  window.deleteAlarm = function(id) {
    alarms = alarms.filter(alarm => alarm.id !== id);
    saveAlarms();
    renderAlarms();
    updateNextAlarmSummary();
  };

  // 8. 데이터 관리 및 렌더링
  function saveAlarms() {
    localStorage.setItem('neo_alarms', JSON.stringify(alarms));
  }

  function renderAlarms() {
    alarmsList.innerHTML = '';
    
    // 만약 알람이 없으면 안내 텍스트 노출
    if (alarms.length === 0) {
      alarmsList.innerHTML = '<div class="no-alarms">등록된 알람이 없습니다.</div>';
      return;
    }

    // 시간 순으로 정렬하여 표시
    const sortedAlarms = [...alarms].sort((a, b) => {
      if (a.hour !== b.hour) return a.hour - b.hour;
      if (a.minute !== b.minute) return a.minute - b.minute;
      return a.second - b.second;
    });

    sortedAlarms.forEach(alarm => {
      const ampm = alarm.hour >= 12 ? '오후' : '오전';
      const displayHour = alarm.hour % 12 === 0 ? 12 : alarm.hour % 12;
      const timeStr = `${String(displayHour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}:${String(alarm.second).padStart(2, '0')}`;
      
      // 요일 정보 텍스트 포맷
      let repeatStr = '1회성';
      if (alarm.repeat.length > 0) {
        if (alarm.repeat.length === 7) {
          repeatStr = '매일';
        } else {
          const daysMap = {1:'월', 2:'화', 3:'수', 4:'목', 5:'금', 6:'토', 0:'일'};
          repeatStr = alarm.repeat.map(d => daysMap[d]).join(', ') + ' 반복';
        }
      }

      // 사운드 한글 명칭
      const soundNames = {
        'digital': '디지털 비프',
        'bell': '클래식 벨',
        'chime': '부드러운 차임',
        'siren': '경보 사이렌'
      };
      const soundName = soundNames[alarm.sound] || '디지털 비프';

      const alarmItem = document.createElement('div');
      alarmItem.className = `alarm-item ${alarm.enabled ? '' : 'disabled'}`;
      
      alarmItem.innerHTML = `
        <div class="alarm-item-left">
          <div class="alarm-time-display">
            <span class="alarm-ampm">${ampm}</span>
            <span class="alarm-time">${timeStr}</span>
          </div>
          <div class="alarm-label">${alarm.label} (${soundName})</div>
          <div class="alarm-repeat">${repeatStr}</div>
        </div>
        <div class="alarm-item-right">
          <label class="switch">
            <input type="checkbox" ${alarm.enabled ? 'checked' : ''} onclick="toggleAlarm(${alarm.id})">
            <span class="slider"></span>
          </label>
          <button class="delete-btn" onclick="deleteAlarm(${alarm.id})" title="알람 삭제">
            🗑️
          </button>
        </div>
      `;
      alarmsList.appendChild(alarmItem);
    });
  }

  // 다음 예약 알람까지 남은 시간 요약 제공
  function updateNextAlarmSummary() {
    const activeAlarms = alarms.filter(a => a.enabled);
    if (activeAlarms.length === 0) {
      nextAlarmInfo.textContent = '예약된 활성 알람이 없습니다.';
      return;
    }

    const now = new Date();
    let minDiff = Infinity;
    let nextAlarm = null;

    activeAlarms.forEach(alarm => {
      const alarmTime = new Date(now);
      alarmTime.setHours(alarm.hour, alarm.minute, alarm.second, 0);

      // 요일 반복이 있는 알람의 경우
      if (alarm.repeat.length > 0) {
        let daysUntil = 8;
        alarm.repeat.forEach(day => {
          let diff = day - now.getDay();
          if (diff < 0) diff += 7; // 요일이 지났으면 다음주
          if (diff === 0 && alarmTime < now) diff = 7; // 오늘이지만 시간이 지났으면 다음주
          if (diff < daysUntil) daysUntil = diff;
        });

        alarmTime.setDate(alarmTime.getDate() + daysUntil);
      } else {
        // 1회성 알람인데 오늘 시간이 지났으면 내일로 설정
        if (alarmTime <= now) {
          alarmTime.setDate(alarmTime.getDate() + 1);
        }
      }

      const diffMs = alarmTime - now;
      if (diffMs > 0 && diffMs < minDiff) {
        minDiff = diffMs;
        nextAlarm = { alarm, alarmTime };
      }
    });

    if (nextAlarm) {
      const diffMinutes = Math.ceil(minDiff / (1000 * 60));
      const hoursLeft = Math.floor(diffMinutes / 60);
      const minsLeft = diffMinutes % 60;
      
      let timeLeftStr = '';
      if (hoursLeft > 0) {
        timeLeftStr += `${hoursLeft}시간 `;
      }
      timeLeftStr += `${minsLeft}분 뒤`;

      const ampm = nextAlarm.alarm.hour >= 12 ? '오후' : '오전';
      const dispHour = nextAlarm.alarm.hour % 12 === 0 ? 12 : nextAlarm.alarm.hour % 12;
      const timeStr = `${ampm} ${String(dispHour).padStart(2, '0')}:${String(nextAlarm.alarm.minute).padStart(2, '0')}`;

      nextAlarmInfo.innerHTML = `다음 알람: <span>${timeStr} (${nextAlarm.alarm.label})</span> - 약 <strong>${timeLeftStr}</strong> 울림`;
    } else {
      nextAlarmInfo.textContent = '예약된 활성 알람이 없습니다.';
    }
  }

  // 9. 데스크톱 알림 연동
  function updateNotificationButtonState() {
    if (!('Notification' in window)) {
      notiPermissionBtn.style.display = 'none';
      return;
    }

    if (Notification.permission === 'granted') {
      notiPermissionBtn.textContent = '✅ 알림 허용됨';
      notiPermissionBtn.classList.add('allowed');
    } else if (Notification.permission === 'denied') {
      notiPermissionBtn.textContent = '❌ 알림 거부됨';
      notiPermissionBtn.style.background = 'rgba(255, 8, 68, 0.1)';
      notiPermissionBtn.style.color = '#ff0844';
      notiPermissionBtn.style.borderColor = '#ff0844';
    } else {
      notiPermissionBtn.textContent = '🔔 알림 권한 허용';
      notiPermissionBtn.classList.remove('allowed');
    }
  }

  function requestNotificationPermission() {
    if (!('Notification' in window)) return;

    // 사운드 재생도 함께 승인 유도
    if (window.soundManager) {
      window.soundManager.init();
    }

    Notification.requestPermission().then(permission => {
      updateNotificationButtonState();
      if (permission === 'granted') {
        new Notification('NeoAlarm', {
          body: '데스크톱 알림이 활성화되었습니다!',
          icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%2300f2fe"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>'
        });
      }
    });
  }

  function sendDesktopNotification(title, bodyText) {
    if (Notification.permission === 'granted') {
      new Notification(title, {
        body: bodyText,
        requireInteraction: true, // 사용자가 닫기 전까지 떠있게 설정
        icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23ff0844"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>'
      });
    }
  }
});
