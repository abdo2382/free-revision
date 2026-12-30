// الميعاد ورقم الواتساب ولينك الشيت مش هنا. كلهم في CONFIG في أول ملف index.html
(() => {
  const SAVED = 'free-revision-registration'; // اسم مختلف عن صفحة الأسعار، عشان الصفحتين على نفس الدومين
  const CHOICE = 'الحصة المجانية';            // اللي بيتكتب في خانة "الاختيار" في الشيت
  const LABEL = 'سجل ببلاش';
  const $ = id => document.getElementById(id);
  const form = $('form');

  // ---------- واتساب ----------
  const digits = text => String(text || '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/\D/g, '');
  // بيقبل 010 و+2010 و002010، بمسافات أو من غير، وبأرقام عربي. ويرجعه 01xxxxxxxxx أو فاضي لو غلط
  const egyptianMobile = text => {
    const n = digits(text).replace(/^(?:00)?20(?=1\d{9}$)/, '0');
    return /^01[0125]\d{8}$/.test(n) ? n : '';
  };
  const whatsapp = message => `https://wa.me/2${egyptianMobile(CONFIG.whatsapp)}?text=${encodeURIComponent(message)}`;
  $('ask').href = whatsapp('السلام عليكم، عندي سؤال عن مراجعة البرمجة للبكالوريا.');

  // ---------- الفورم ----------
  const RULES = {
    name:   v => v.trim().length >= 3 ? '' : 'اكتب الاسم.',
    phone:  v => !v.trim() ? 'اكتب رقم الواتساب.' : egyptianMobile(v) ? '' : 'الرقم ده مش مظبوط. اكتب رقم موبايل مصري من 11 رقم، زي 01012345678.',
    school: v => v.trim().length >= 2 ? '' : 'اكتب اسم المدرسة.',
  };
  const check = field => {
    const input = form.elements[field], message = RULES[field](input.value), box = $(`${field}-error`);
    box.textContent = message;
    box.hidden = !message;
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !message;
  };
  Object.keys(RULES).forEach(field => {
    const input = form.elements[field];
    input.addEventListener('blur', () => { if (input.value.trim()) check(field); });
    input.addEventListener('input', () => { if (!$(`${field}-error`).hidden) check(field); });
  });
  form.addEventListener('focusin', () => { new Image().src = CONFIG.scriptUrl ? 'assets/registered.webp' : 'assets/monitor.webp'; }, { once: true });

  // زرار المسافة بينزل وهو بيتداس
  const keyboard = $('keyboard'), button = $('submit');
  let busy = false;
  const press = down => keyboard.classList.toggle('down', down || busy);
  button.addEventListener('pointerdown', () => press(true));
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(e => button.addEventListener(e, () => press(false)));

  const setBusy = on => {
    busy = on;
    press(on);
    form.setAttribute('aria-busy', on);
    button.textContent = on ? 'بنسجّل...' : LABEL;
  };

  const send = async data => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      // من غير headers مخصوصة، عشان المتصفح يبعته لجوجل على طول
      const answer = await (await fetch(CONFIG.scriptUrl, { method: 'POST', body: JSON.stringify(data), signal: stop.signal })).json();
      if (!answer.ok) throw new Error(answer.error || 'refused');
      return answer;
    } finally { clearTimeout(timer); }
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    $('failed').hidden = true;
    const wrong = Object.keys(RULES).filter(field => !check(field));
    if (wrong.length) { form.elements[wrong[0]].focus(); return; }

    const data = {
      name: form.elements.name.value.trim().replace(/\s+/g, ' '),
      phone: egyptianMobile(form.elements.phone.value),
      school: form.elements.school.value.trim().replace(/\s+/g, ' '),
      choice: CHOICE,
      amount: 0,
      website: form.elements.website.value,
    };
    setBusy(true);
    try {
      // من غير لينك الشيت: مفيش حاجة بتتحفظ، والبيانات كلها بتتبعت على واتساب
      const inSheet = !!CONFIG.scriptUrl;
      const answer = inSheet ? await send(data) : {};
      const group = /^https:\/\/(chat\.)?whatsapp\.com\//.test(answer.group || '') ? answer.group : ''; // لينك الجروب بييجي من الشيت بعد التسجيل بس
      localStorage.setItem(SAVED, JSON.stringify({ name: data.name, inSheet, group, ...(inSheet ? {} : { phone: data.phone, school: data.school }) }));
      form.reset();
      history.pushState(null, '', '#done');
      route();
    } catch (error) {
      console.error(error);
      const link = document.createElement('a');
      link.textContent = 'ابعت بياناتك على واتساب';
      link.target = '_blank';
      link.rel = 'noopener';
      link.href = whatsapp(`تسجيل جديد في مراجعة البرمجة للبكالوريا.\nالاسم: ${data.name}\nالرقم: ${data.phone}\nالمدرسة: ${data.school}\nالاختيار: ${CHOICE}`);
      $('failed').replaceChildren('التسجيل مكملش، غالبًا من النت. دوس على الزرار تاني، أو ', link, '.');
      $('failed').hidden = false;
      $('failed').scrollIntoView({ block: 'center' });
    } finally { setBusy(false); }
  });

  // ---------- صفحة "تم التسجيل" ----------
  const saved = () => { try { const s = JSON.parse(localStorage.getItem(SAVED)); return s && s.name ? s : null; } catch { return null; } };

  // "عبد الرحمن" و"نور الدين" اسم واحد مش اتنين
  const firstName = name => { const [a, b = ''] = name.split(' '); return /^(عبد|أبو|ابو)$/.test(a) || b === 'الدين' ? `${a} ${b}` : a; };

  function route() {
    const s = saved(), done = location.hash === '#done' && !!s;
    $('page').hidden = done;
    $('done').hidden = !done;
    document.documentElement.classList.toggle('is-done', done);
    document.querySelector('meta[name="theme-color"]').content = done ? '#4fcfa6' : '#1f3df0';
    $('resume').hidden = !s;
    if (s) $('resume').textContent = `لينك الجروب، تسجيل ${s.name}`;
    if (!done) return;

    $('done-title').textContent = `${s.inSheet ? 'تم التسجيل' : 'فاضل خطوة'} يا ${firstName(s.name)}`;
    $('done-art').src = s.inSheet ? 'assets/registered.webp' : 'assets/monitor.webp'; // "تم التسجيل" أو "فاضل زرار واحد"
    const when = CONFIG.freeWhen ? `الحصة ${CONFIG.freeWhen.replace(/ (\d+) /g, '\u00a0$1\u00a0')}. ` : ''; // عشان "الساعة 8 بالليل" ما تتقسمش على سطرين
    $('joined').textContent = s.group ? `${when}فاضل تدخل الجروب، لينك الحصة هينزل فيه.` : `${when}ابعتلنا على واتساب وهنبعتلك لينك الجروب.`;
    $('group').textContent = s.group ? 'ادخل جروب الواتساب' : 'اطلب لينك الجروب';
    $('group').href = s.group || whatsapp(`السلام عليكم، أنا ${s.name}.\nسجلت في أول حصة مراجعة برمجة المجانية، ومحتاج لينك الجروب.${s.inSheet ? '' : `\nالرقم: ${s.phone}\nالمدرسة: ${s.school}`}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('done-title').focus({ preventScroll: true });
  }
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);

  $('again').addEventListener('click', () => {
    localStorage.removeItem(SAVED);
    location.hash = '#register';
  });

  // ---------- دخول العناصر ----------
  const movers = document.querySelectorAll('[data-rise]');
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    movers.forEach(el => seen.observe(el));
  } else movers.forEach(el => el.classList.add('in'));

  if (CONFIG.freeWhen) { $('when').textContent = CONFIG.freeWhen; $('when').hidden = false; }
  route();
})();
