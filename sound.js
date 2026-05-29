/**
 * Web Audio API를 활용한 알람 사운드 합성 및 재생 엔진
 */
class AlarmSoundManager {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.intervalId = null;
    this.oscillators = [];
    this.gainNodes = [];
  }

  /**
   * 오디오 컨텍스트 초기화 (사용자 인터랙션 후 호출 필요)
   */
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * 알람 사운드 재생 시작
   * @param {string} type - 사운드 타입 ('digital', 'bell', 'chime', 'siren')
   */
  play(type) {
    this.init();
    this.stop();
    this.isPlaying = true;
    
    switch (type) {
      case 'digital':
        this.playDigital();
        break;
      case 'bell':
        this.playBell();
        break;
      case 'chime':
        this.playChime();
        break;
      case 'siren':
        this.playSiren();
        break;
      default:
        this.playDigital();
    }
  }

  /**
   * 재생 중인 모든 알람음 중지 및 자원 정리
   */
  stop() {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    // 동작 중인 오실레이터 중지
    this.oscillators.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {
        // 이미 정지되었거나 준비되지 않은 경우 에러 방지
      }
    });
    this.oscillators = [];
    
    this.gainNodes.forEach(gain => {
      try {
        gain.disconnect();
      } catch (e) {}
    });
    this.gainNodes = [];
  }

  /**
   * 1. 디지털 비프음 (삐- 삐- 삐- 삐-)
   */
  playDigital() {
    const playBeep = () => {
      if (!this.isPlaying) return;
      
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'square';
      osc.frequency.setValueAtTime(987.77, now); // B5 note (날카로운 높은음)
      
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.3);
      
      this.oscillators.push(osc);
      this.gainNodes.push(gain);
    };

    playBeep();
    this.intervalId = setInterval(playBeep, 600);
  }

  /**
   * 2. 클래식 벨 (뎅~ 뎅~ 뎅~)
   */
  playBell() {
    const playDing = () => {
      if (!this.isPlaying) return;

      const now = this.ctx.currentTime;
      // 클래식 종소리 주파수 배음 조합 (금속성 느낌)
      const frequencies = [440, 554.37, 659.25, 880, 1200]; 
      
      frequencies.forEach((freq, index) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        
        // 배음마다 서로 다른 속도로 잔향이 감쇠하도록 설정
        const decay = 2.5 / (index * 0.5 + 1);
        const volume = (0.1 / frequencies.length) * (5 - index) / 5;
        
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + decay);
        
        this.oscillators.push(osc);
        this.gainNodes.push(gain);
      });
    };

    playDing();
    this.intervalId = setInterval(playDing, 2000);
  }

  /**
   * 3. 차임음 (또로롱~ 부드러운 아르페지오)
   */
  playChime() {
    const playSequence = () => {
      if (!this.isPlaying) return;
      
      const now = this.ctx.currentTime;
      // C Major 7th 아르페지오 (C5 - E5 - G5 - B5)
      const notes = [523.25, 659.25, 783.99, 987.77]; 
      
      notes.forEach((freq, index) => {
        const timeOffset = index * 0.12; // 0.12초 간격으로 계단식 재생
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle'; // 부드러운 삼각파
        osc.frequency.setValueAtTime(freq, now + timeOffset);
        
        gain.gain.setValueAtTime(0.0, now + timeOffset);
        gain.gain.linearRampToValueAtTime(0.08, now + timeOffset + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + timeOffset + 1.2);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + 1.2);
        
        this.oscillators.push(osc);
        this.gainNodes.push(gain);
      });
    };

    playSequence();
    this.intervalId = setInterval(playSequence, 2200);
  }

  /**
   * 4. 사이렌 경보음 (우웅~ 위잉~ 빠르고 긴박한 톤 변조)
   */
  playSiren() {
    const playSirenSound = () => {
      if (!this.isPlaying) return;
      
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sawtooth'; // 날카로운 톱니파
      osc.frequency.setValueAtTime(500, now);
      // 0.5초 동안 주파수를 500Hz -> 1000Hz -> 500Hz로 스윕
      osc.frequency.linearRampToValueAtTime(1000, now + 0.4);
      osc.frequency.linearRampToValueAtTime(500, now + 0.8);
      
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.setValueAtTime(0.08, now + 0.7);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.8);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.8);
      
      this.oscillators.push(osc);
      this.gainNodes.push(gain);
    };

    playSirenSound();
    this.intervalId = setInterval(playSirenSound, 850);
  }
}

// 전역 객체로 인스턴스화하여 내보냄
window.soundManager = new AlarmSoundManager();
