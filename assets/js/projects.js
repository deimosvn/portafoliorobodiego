// Visor de proyectos: cada proyecto se abre en una mini pestaña con su ficha completa
// (resumen, ficha técnica, cifras, cómo funciona, tecnologías y proyectos relacionados).
// Las pestañas se pueden cambiar con el teclado, cerrar, minimizar y compartir con su propio enlace (#p-qubiko).
(function projects() {
  const dlg = document.getElementById('pv');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const I = window.i18n || { t: k => k, tr: s => s, lang: 'es', locale: 'es-MX' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LI = { es: 0, en: 1, ja: 2, zh: 3 };
  // Movimiento de la ventana: crece desde la tarjeta que la abrió (o desde el dock) y al cerrarse se hunde,
  // o se encoge hacia la esquina del dock al minimizarla
  const win = dlg.querySelector('.pv-win');
  const SPRING = (window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)') &&
    getComputedStyle(document.documentElement).getPropertyValue('--spring-soft').trim()) || 'cubic-bezier(.2,.95,.3,1)';
  let from = null, exiting = null, exitAfter = null;
  const T = (es, en, ja, zh) => [es, en, ja, zh];
  // Texto en el idioma actual: arreglo [es, en, ja, zh], clave existente de i18n ('@q.desc') o texto neutro
  const say = v => (v == null ? '' : Array.isArray(v) ? (v[LI[I.lang] || 0] != null ? v[LI[I.lang] || 0] : v[0]) : (typeof v === 'string' && v[0] === '@' ? I.t(v.slice(1)) : String(v)));
  const scratch = document.createElement('div');
  const plain = v => { scratch.innerHTML = say(v); return scratch.textContent.trim(); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // ---------- textos de la interfaz ----------
  const U = {
    spec: T('Ficha técnica', 'Spec sheet', '仕様', '技术规格'),
    stack: T('Tecnologías', 'Tech stack', '技術スタック', '技术栈'),
    next: T('Siguiente proyecto', 'Next project', '次のプロジェクト', '下一个项目'),
    inSite: T('Ver en el portafolio', 'See it in the portfolio', 'ポートフォリオで見る', '在作品集中查看'),
    newTab: T('Nueva pestaña', 'New tab', '新しいタブ', '新标签页'),
    all: T('Todos los proyectos', 'All projects', 'すべてのプロジェクト', '全部项目'),
    allP: T('{n} proyectos. Ábrelos en pestañas para compararlos.', '{n} projects. Open them in tabs to compare them.', '{n} 件のプロジェクト。タブで開いて比べられます。', '共 {n} 个项目，可在标签页中打开对比。'),
    find: T('Buscar por nombre o tecnología', 'Search by name or technology', '名前や技術で検索', '按名称或技术搜索'),
    none: T('Sin resultados', 'No results', '該当なし', '没有结果'),
    copied: T('Enlace copiado', 'Link copied', 'リンクをコピーしました', '链接已复制'),
    copyFail: T('Copia el enlace de la barra de direcciones', 'Copy the link from the address bar', 'アドレスバーからリンクをコピーしてください', '请从地址栏复制链接'),
    closeX: T('Cerrar {x}', 'Close {x}', '{x} を閉じる', '关闭 {x}'),
    open: T('Proyectos abiertos', 'Open projects', '開いているプロジェクト', '已打开的项目'),
    reopen: T('Volver a abrir el visor de proyectos ({n} pestañas)', 'Reopen the project viewer ({n} tabs)', 'プロジェクトビューアを再び開く（タブ {n} 件）', '重新打开项目查看器（{n} 个标签页）'),
    limit: T('Se cerró la pestaña más antigua', 'The oldest tab was closed', '最も古いタブを閉じました', '已关闭最早的标签页'),
    viewer: T('Visor de proyectos', 'Project viewer', 'プロジェクトビューア', '项目查看器'),
    oss: T('Código abierto', 'Open source', 'オープンソース', '开源'),
    study: T('Estudio de diseño', 'Design study', '設計スタディ', '设计研究'),
    portfolio: T('Portafolio', 'Portfolio', 'ポートフォリオ', '作品集'),
  };
  const u = (k, vars) => { let s = say(U[k]); if (vars) Object.keys(vars).forEach(v => { s = s.split('{' + v + '}').join(vars[v]); }); return s; };

  // Etiquetas de la ficha técnica
  const L = {
    type: T('Tipo', 'Type', '種類', '类型'), role: T('Rol', 'Role', '役割', '角色'), since: T('Desde', 'Since', '開始', '起始'),
    status: T('Estado', 'Status', 'ステータス', '状态'), site: T('Sitio', 'Website', 'サイト', '网站'), license: T('Licencia', 'License', 'ライセンス', '许可证'),
    platform: T('Plataforma', 'Platform', 'プラットフォーム', '平台'), hw: T('Hardware', 'Hardware', 'ハードウェア', '硬件'), ai: T('IA', 'AI', 'AI', 'AI'),
    quantum: T('Cuántica', 'Quantum', '量子', '量子'), method: T('Método', 'Method', '手法', '方法'), program: T('Programa', 'Program', 'プログラム', '计划'),
    city: T('Ciudad', 'City', '都市', '城市'), challenge: T('Reto', 'Challenge', 'チャレンジ', '挑战'), result: T('Resultado', 'Result', '結果', '结果'),
    sheet: T('Lámina', 'Sheet', '図面', '图号'), scale: T('Escala', 'Scale', '縮尺', '比例'), env: T('Envolvente', 'Envelope', '外形寸法', '外形尺寸'),
    parts: T('Piezas', 'Parts', '部品数', '零件'), sw: T('Software', 'Software', 'ソフトウェア', '软件'), viewer: T('Visor', 'Viewer', 'ビューア', '查看器'),
    lang: T('Lenguajes', 'Languages', '言語', '语言'), conn: T('Conexión', 'Connectivity', '接続', '连接'), fw: T('Firmware', 'Firmware', 'ファームウェア', '固件'),
    input: T('Entrada', 'Input', '入力', '输入'), output: T('Salida', 'Output', '出力', '输出'), inst: T('Institución', 'Institution', '機関', '机构'),
    contest: T('Concurso', 'Competition', 'コンテスト', '竞赛'), app: T('Solicitud', 'Application', '出願番号', '申请号'), filed: T('Presentada', 'Filed', '出願日', '申请日期'),
    forWho: T('Para', 'For', '対象', '面向'), ctrl: T('Controlador', 'Controller', 'コントローラ', '控制器'), algo: T('Algoritmo', 'Algorithm', 'アルゴリズム', '算法'),
    metrics: T('Métricas', 'Metrics', '評価指標', '评估指标'), note: T('Nota', 'Note', '注記', '备注'), project: T('Proyecto', 'Project', 'プロジェクト', '项目'),
  };
  // Títulos de las secciones de cada ficha
  const H = {
    how: T('Cómo funciona', 'How it works', '仕組み', '工作原理'), arch: T('Arquitectura', 'Architecture', 'アーキテクチャ', '架构'),
    feat: T('Funciones', 'Features', '主な機能', '功能'), prod: T('Producto', 'Product', 'プロダクト', '产品'),
    rec: T('Reconocimientos y prensa', 'Awards and press', '受賞・メディア', '奖项与媒体'), inc: T('Qué incluye', 'What’s included', '内容', '包含内容'),
    origin: T('Origen', 'Origin', '始まり', '起源'), learn: T('Cómo aprende', 'How it learns', '学習の流れ', '学习过程'),
    phys: T('Física', 'Physics', '物理モデル', '物理模型'), try: T('Pruébalo', 'Try it', '試してみる', '动手试试'),
    loop: T('Lazo de control', 'Control loop', '制御ループ', '控制回路'), valid: T('Validación', 'Validation', '検証', '验证'),
    flow: T('Flujo', 'Pipeline', 'フロー', '流程'), ctx: T('Contexto', 'Context', '背景', '背景'),
    why: T('Por qué cuántica', 'Why quantum', 'なぜ量子か', '为何用量子'), metrics: T('Métricas', 'Metrics', '評価指標', '评估指标'),
    modules: T('Módulos', 'Modules', 'モジュール', '模块'), obj: T('Función objetivo', 'Objective function', '目的関数', '目标函数'),
    ai: T('Modelos de IA', 'AI models', 'AIモデル', 'AI 模型'), q: T('Algoritmos cuánticos', 'Quantum algorithms', '量子アルゴリズム', '量子算法'),
    class: T('Una clase, paso a paso', 'A class, step by step', '授業の流れ', '一堂课的流程'), sci: T('Ciencia real', 'Real science', '本物の科学', '真实科学'),
    robot: T('Don Rover, el robot', 'Don Rover, the robot', 'ロボット「Don Rover」', '机器人 Don Rover'), a11y: T('Accesible', 'Accessible', 'アクセシビリティ', '无障碍'),
    gestures: T('Gestos', 'Gestures', 'ジェスチャー', '手势'), sec: T('Seguridad', 'Security', 'セキュリティ', '安全'),
    problem: T('El problema', 'The problem', '課題', '问题'), compiler: T('Compilador', 'Compiler', 'コンパイラ', '编译器'),
    guar: T('Garantías', 'Guarantees', '保証', '保障'), asm: T('Ensamble', 'Assembly', 'アセンブリ', '装配'),
    bom: T('Lista de materiales', 'Bill of materials', '部品表', '物料清单'), rel: T('Proyectos relacionados', 'Related projects', '関連プロジェクト', '相关项目'),
    adv: T('Ventajas', 'Advantages', '特長', '优势'), conn: T('Conexión', 'Connectivity', '接続', '连接'), eco: T('Ecosistema', 'Ecosystem', 'エコシステム', '生态'),
  };

  // Textos comunes de las simulaciones del laboratorio (#simlab)
  const SIM = {
    kind: T('Simulación · Physical AI', 'Simulation · Physical AI', 'シミュレーション · フィジカルAI', '仿真 · 物理 AI'),
    live: { s: 'live', t: T('Simulación en vivo en esta página', 'Live simulation on this page', 'このページでライブ実行中', '本页实时运行') },
    open: T('Abrir en el laboratorio', 'Open in the lab', 'ラボで開く', '在实验室中打开'),
    cap: T('Captura del laboratorio: materiales PBR, sombras suaves y luz de estudio', 'Lab capture: PBR materials, soft shadows and studio lighting', 'ラボのキャプチャ：PBR マテリアル、ソフトシャドウ、スタジオ照明', '实验室截图：PBR 材质、柔和阴影与摄影棚光照'),
    model: T('Modelo', 'Model', 'モデル', '模型'), gait: T('Marcha', 'Gait', '歩容', '步态'), ctrl: T('Control', 'Control', '制御', '控制'),
    sens: T('Sensores', 'Sensors', 'センサー', '传感器'), flow: T('Flujo de trabajo', 'Workflow', 'ワークフロー', '工作流程'),
    head: T('IMU y cámara en la cabeza', 'IMU and head camera', 'IMU と頭部カメラ', 'IMU 与头部相机'),
    plat: T('Three.js en el navegador: réplica interactiva del modelo', 'Three.js in the browser: an interactive replica of the model', 'ブラウザ上の Three.js（モデルのインタラクティブな再現）', '浏览器中的 Three.js：模型的交互式复现'),
    note: T('Valores del modelo simulado en el navegador, no mediciones de un robot físico.', 'Values from the model simulated in the browser, not measurements from a physical robot.', 'ブラウザでシミュレーションしたモデルの値であり、実機の測定値ではありません。', '数值来自浏览器中的仿真模型，并非实体机器人的测量值。'),
    topics: T('Tópicos estilo ROS 2', 'ROS 2–style topics', 'ROS 2 形式のトピック', 'ROS 2 风格话题'),
    legs: T('<code>/joint_states</code>: cadera y rodilla de cada pierna.', '<code>/joint_states</code>: hip and knee of each leg.', '<code>/joint_states</code>：各脚の股関節と膝。', '<code>/joint_states</code>：每条腿的髋关节与膝关节。'),
    imu: T('<code>/imu</code>: roll y pitch del cuerpo.', '<code>/imu</code>: body roll and pitch.', '<code>/imu</code>：胴体のロールとピッチ。', '<code>/imu</code>：机身横滚角与俯仰角。'),
    odom: T('<code>/odom</code>: velocidad y rumbo.', '<code>/odom</code>: speed and heading.', '<code>/odom</code>：速度と方位。', '<code>/odom</code>：速度与航向。'),
    cam: T('<code>/camera/image_raw</code>: imagen de la cámara a bordo con filtro Sobel y detecciones con su distancia.', '<code>/camera/image_raw</code>: onboard camera image with a Sobel filter and detections with their distance.', '<code>/camera/image_raw</code>：搭載カメラの画像。Sobel フィルタと距離付きの検出結果を表示。', '<code>/camera/image_raw</code>：机载相机图像，带 Sobel 滤波和含距离的检测结果。'),
    tryWalk: T('En el laboratorio de esta página puedes empujarlo, pausarlo, girar la cámara arrastrando y activar la visión y los ejes TF.', 'In the lab on this page you can push it, pause it, drag to orbit the camera and toggle the vision view and the TF axes.', 'このページのラボでは、押す、一時停止する、ドラッグでカメラを回す、ビジョン表示と TF 軸を切り替える、といった操作ができます。', '在本页的实验室中，你可以推它、暂停、拖动旋转相机，并切换视觉画面和 TF 坐标轴。'),
    m: {
      dof: T('grados de libertad del modelo', 'degrees of freedom in the model', 'モデルの自由度', '模型自由度'),
      cycle: T('ciclo de marcha', 'gait cycle', '歩行周期', '步态周期'),
      stance: T('del ciclo con el pie en apoyo', 'of the cycle with the foot in stance', '周期に占める立脚期', '周期中脚处于支撑相的比例'),
      speed: T('velocidad de avance', 'forward speed', '前進速度', '前进速度'),
    },
  };

  // ---------- proyectos ----------
  const GH = 'https://github.com/deimosvn/';
  const LIST = [
    {
      id: 'qubiko', group: 'startups', ico: 'QB', at: 'startups', tab: 'Qubiko', title: 'Qubiko', kind: '@q.crumbs', sum: '@q.desc',
      chips: [{ s: 'live', t: '@hb.live' }, { s: 'award', t: '@q.st' }, 'NVIDIA Inception'],
      links: [{ k: 'site', href: 'https://qubiko.com.mx', t: 'qubiko.com.mx' }],
      media: { img: ['qubiko.webp', 1200, 750, 'qubiko.com.mx', '@q.alt'] },
      spec: [
        [L.type, T('Startup EdTech · IA + hardware', 'EdTech startup · AI + hardware', 'EdTechスタートアップ · AI＋ハードウェア', 'EdTech 创业公司 · AI + 硬件')],
        [L.role, '@x1.h'], [L.since, '2026'],
        [T('Cofundadores', 'Co-founders', '共同創業者', '联合创始人'), 'Daniel Jared Curiel Avalos · América Michelle Rodríguez Solís'],
        [L.hw, 'Qubiko Core · DowelBot'], [L.program, 'NVIDIA Inception'],
        [L.site, '<a href="https://qubiko.com.mx" target="_blank" rel="noopener">qubiko.com.mx ↗</a>'],
      ],
      metrics: [
        ['@m.2n', '@m.2'],
        ['$50,000', T('MXN de beca del Reto POSiBLE Bécalos', 'MXN scholarship from the Reto POSiBLE Bécalos', 'Reto POSiBLE Bécalos の奨学金（メキシコペソ）', 'Reto POSiBLE Bécalos 奖学金（墨西哥比索）')],
        ['4', T('entregables por idea: diseño 3D, código, diagrama eléctrico y ruta de pasos', 'deliverables per idea: 3D design, code, wiring diagram and build steps', 'アイデアごとの成果物：3D設計、コード、電気配線図、組み立て手順', '每个想法的交付物：3D 设计、代码、电路图和搭建步骤')],
      ],
      secs: [
        { h: H.how, steps: ['@q.r1', '@q.r2', '@q.r3'], core: 1 },
        { h: H.prod, ul: ['@x1.a', '@x1.b', '@x1.c'] },
        { h: H.rec, wide: true, ul: [
          T('<b>1.<sup>er</sup> lugar nacional</b> en el Reto POSiBLE Bécalos 2026, con una beca de $50,000 MXN.', '<b>1st place nationally</b> in the Reto POSiBLE Bécalos 2026, with a $50,000 MXN scholarship.', '<b>Reto POSiBLE Bécalos 2026 で全国1位</b>。5万メキシコペソの奨学金を獲得。', '在 2026 Reto POSiBLE Bécalos 中获得<b>全国第一名</b>，并获 5 万墨西哥比索奖学金。'),
          T('<b>NVIDIA Inception</b>, el programa de NVIDIA para startups de IA.', '<b>NVIDIA Inception</b>, NVIDIA’s program for AI startups.', 'NVIDIA の AI スタートアップ支援プログラム <b>NVIDIA Inception</b> に参加。', '入选 NVIDIA 面向 AI 创业公司的 <b>NVIDIA Inception</b> 计划。'),
          T('Notas en <b>El Imparcial</b> y <b>Uniradio Informa</b>, y entrevista en <b>Canal 66</b> sobre robótica, programación e IA para niños y jóvenes.', 'Coverage in <b>El Imparcial</b> and <b>Uniradio Informa</b>, and an interview on <b>Canal 66</b> about robotics, coding and AI for kids and teens.', '<b>El Imparcial</b>、<b>Uniradio Informa</b> で紹介され、<b>Canal 66</b> では子どもと若者向けのロボット・プログラミング・AI についてインタビュー。', '<b>El Imparcial</b> 与 <b>Uniradio Informa</b> 作了报道，<b>Canal 66</b> 就面向儿童和青少年的机器人、编程与 AI 进行了专访。'),
        ] },
      ],
      tags: ['Qubiko Core', 'DowelBot', 'EdTech', 'STEM', 'NVIDIA Inception'],
      rel: ['crai', 'donrover'],
    },
    {
      id: 'crai', group: 'startups', ico: 'CR', at: 'startups', tab: 'CRAI Club', title: 'CRAI Club', kind: '@c.crumbs', sum: '@c.desc',
      chips: [{ s: 'live', t: '@hb.live' }, 'Mexicali · 686', 'Build Night'],
      links: [{ k: 'site', href: 'https://www.clubcrai.com', t: 'clubcrai.com' }, { k: 'gh', href: GH + 'CRAI' }],
      media: { img: ['crai.webp', 1200, 750, 'clubcrai.com', '@c.alt'] },
      spec: [
        [L.type, T('Comunidad de founders, makers y creadores', 'Community of founders, makers and creators', 'ファウンダー・メイカー・クリエイターのコミュニティ', '创始人、创客与创作者社区')],
        [L.role, T('Fundador y capitán', 'Founder and captain', '創設者・キャプテン', '创始人兼队长')],
        [L.city, 'Mexicali, B.C. · 686'],
        ['Build Night', T('Jueves de 19:00 a 22:00', 'Thursdays, 7 to 10 p.m.', '毎週木曜 19:00〜22:00', '每周四 19:00–22:00')],
        [L.platform, 'Firebase · Vercel'],
        [L.site, '<a href="https://www.clubcrai.com" target="_blank" rel="noopener">clubcrai.com ↗</a>'],
      ],
      secs: [
        { h: H.inc, ul: [
          T('<b>App del club:</b> Inicio, People, Projects, Community, Events, Explore, Collab Match, Quests y Mi perfil.', '<b>Club app:</b> Home, People, Projects, Community, Events, Explore, Collab Match, Quests and My profile.', '<b>クラブアプリ：</b>ホーム、People、Projects、Community、Events、Explore、Collab Match、Quests、マイプロフィール。', '<b>俱乐部应用：</b>首页、People、Projects、Community、Events、Explore、Collab Match、Quests 和个人主页。'),
          T('<b>Cuentas reales con Firebase:</b> registro con Google o correo, perfiles, publicaciones, comentarios, mensajes y panel de administración.', '<b>Real accounts with Firebase:</b> Google or email sign-up, profiles, posts, comments, messages and an admin panel.', '<b>Firebase による本番アカウント：</b>Google またはメールで登録、プロフィール、投稿、コメント、メッセージ、管理パネル。', '<b>基于 Firebase 的真实账户：</b>Google 或邮箱注册、个人资料、帖子、评论、消息和管理后台。'),
          T('<b>Apple Wallet:</b> credencial de miembro con QR a su perfil e invitación al Build Night.', '<b>Apple Wallet:</b> a member pass with a QR code to the profile and a Build Night invite.', '<b>Apple Wallet：</b>プロフィールへの QR 付き会員証と Build Night の招待状。', '<b>Apple Wallet：</b>附个人主页二维码的会员卡和 Build Night 邀请函。'),
          T('<b>Landing:</b> Founders de día y Underground de noche, Weekly Loop, reglas y convocatoria de miembros fundadores.', '<b>Landing page:</b> Founders by day and Underground by night, Weekly Loop, rules and a call for founding members.', '<b>ランディング：</b>昼は Founders、夜は Underground。Weekly Loop、ルール、創設メンバー募集。', '<b>落地页：</b>白天 Founders、夜晚 Underground，Weekly Loop、规则与创始成员招募。'),
        ] },
        { h: H.how, steps: ['@c.r1', '@c.r2', '@c.r3'], core: 0 },
        { h: H.origin, wide: true, p: T('Nació como el Club de Robótica Avanzada e Ingeniería del TecNM Campus Mexicali, con proyectos para University Rover Challenge, el Torneo Mexicano de Robótica y la Baja Robotics League. Hoy también reúne a founders y creadores de toda la ciudad.', 'It started as the Advanced Robotics and Engineering Club at TecNM Campus Mexicali, building for the University Rover Challenge, the Mexican Robotics Tournament and the Baja Robotics League. Today it also brings together founders and creators from across the city.', 'TecNM メヒカリ校の先進ロボット工学クラブとして始まり、University Rover Challenge、メキシコロボット大会、Baja Robotics League に向けて開発してきました。現在は市内のファウンダーやクリエイターも集まる場です。', '它起源于 TecNM 墨西卡利校区的先进机器人与工程俱乐部，参与 University Rover Challenge、墨西哥机器人大赛和 Baja Robotics League。如今也汇聚了全市的创始人和创作者。') },
      ],
      tags: ['Firebase', 'Vercel', 'Apple Wallet', 'Google Analytics', 'GitHub Actions'],
      rel: ['axonr', 'brl'],
    },
    {
      id: 'aiphysics', group: 'ing', ico: 'AI', at: 'ingenieria', tab: 'AI Physics', title: '@l1.h', kind: '@l1.cat', sum: '@l1.p',
      chips: [{ s: 'live', t: T('Demo en vivo en esta página', 'Live demo on this page', 'このページでライブデモ', '本页实时演示') }, 'CEM', 'Sim-to-real'],
      links: [{ k: 'live', href: '#ingenieria', t: '@hb.ai.cta' }, { k: 'gh', href: GH + 'newton', t: T('Fork de Newton (NVIDIA)', 'Newton fork (NVIDIA)', 'Newton のフォーク（NVIDIA）', 'Newton 分支（NVIDIA）') }],
      media: { svg: 'pendulum', cap: T('Péndulo invertido sobre ruedas: estado [x, ẋ, θ, θ̇] y fuerza F del motor', 'Inverted pendulum on wheels: state [x, ẋ, θ, θ̇] and motor force F', '車輪付き倒立振子：状態 [x, ẋ, θ, θ̇] とモーター力 F', '轮式倒立摆：状态 [x, ẋ, θ, θ̇] 与电机推力 F') },
      spec: [
        [T('Modelo', 'Model', 'モデル', '模型'), T('Péndulo invertido sobre ruedas', 'Inverted pendulum on wheels', '車輪付き倒立振子', '轮式倒立摆')],
        [L.method, T('Método de entropía cruzada (CEM)', 'Cross-entropy method (CEM)', 'クロスエントロピー法（CEM）', '交叉熵方法（CEM）')],
        [T('Política', 'Policy', '方策', '策略'), 'F = K · [x, ẋ, θ, θ̇]'],
        [T('Masas', 'Masses', '質量', '质量'), T('Carro 1.0 kg · péndulo 0.3 kg · L = 0.6 m', 'Cart 1.0 kg · pole 0.3 kg · L = 0.6 m', '台車 1.0 kg · 振子 0.3 kg · L = 0.6 m', '小车 1.0 kg · 摆杆 0.3 kg · L = 0.6 m')],
        [T('Paso', 'Time step', '時間刻み', '时间步长'), T('0.02 s · 600 pasos por episodio', '0.02 s · 600 steps per episode', '0.02 s · 1エピソード600ステップ', '0.02 s · 每回合 600 步')],
        [T('Falla si', 'Fails if', '失敗条件', '失败条件'), T('|θ| > 0.8 rad o |x| > 2 m', '|θ| > 0.8 rad or |x| > 2 m', '|θ| > 0.8 rad または |x| > 2 m', '|θ| > 0.8 rad 或 |x| > 2 m')],
        [L.platform, T('JavaScript en el navegador · Canvas 2D', 'JavaScript in the browser · Canvas 2D', 'ブラウザ上の JavaScript · Canvas 2D', '浏览器内 JavaScript · Canvas 2D')],
      ],
      metrics: [
        ['32', T('controladores por generación', 'controllers per generation', '世代あたりの制御器数', '每代控制器数')],
        ['6', T('élite que define la siguiente generación', 'elite that defines the next generation', '次世代を決めるエリート数', '决定下一代的精英数')],
        ['12 s', T('por episodio de prueba', 'per test episode', '1エピソードの長さ', '每个测试回合时长')],
        ['±15 N', T('fuerza máxima del motor', 'maximum motor force', 'モーターの最大力', '电机最大推力')],
      ],
      secs: [
        { h: H.learn, steps: [
          T('Muestrea 32 controladores K alrededor de la media', 'Sample 32 controllers K around the mean', '平均の周りに制御器 K を32個サンプリング', '在均值附近采样 32 个控制器 K'),
          T('Simula cada uno con las mismas condiciones', 'Simulate each one under the same conditions', '同じ条件でそれぞれをシミュレーション', '在相同条件下逐一仿真'),
          T('Conserva los 6 mejores', 'Keep the best 6', '上位6個を残す', '保留最好的 6 个'),
          T('Actualiza la media y σ, y repite', 'Update the mean and σ, then repeat', '平均と σ を更新して繰り返す', '更新均值和 σ 并重复'),
        ], core: 2 },
        { h: H.phys, p: T('Dinámica clásica del carro con péndulo, integrada en el navegador. Todos los candidatos se evalúan con la misma semilla aleatoria, así la comparación es justa.', 'Classic cart-pole dynamics integrated in the browser. Every candidate is evaluated with the same random seed, so the comparison is fair.', '台車付き倒立振子の古典的な力学をブラウザ内で積分。すべての候補を同じ乱数シードで評価するため、比較は公平です。', '在浏览器中积分经典的小车倒立摆动力学。所有候选者使用同一随机种子评估，比较公平。') },
        { h: H.try, wide: true, p: T('En la lámina 01 de Ingeniería puedes empujar el robot, reiniciar el aprendizaje o pausarlo. Con la política estable, el robot recupera el equilibrio después de cada empujón.', 'On sheet 01 of the Engineering tab you can push the robot, restart learning or pause it. Once the policy is stable, the robot regains its balance after every push.', '「エンジニアリング」の図面01では、ロボットを押したり、学習をリセット・一時停止したりできます。方策が安定すると、押されてもバランスを取り戻します。', '在“工程”页的图 01 中，你可以推动机器人、重新开始学习或暂停。策略稳定后，机器人每次被推都能恢复平衡。') },
      ],
      tags: ['JavaScript', 'Canvas 2D', 'CEM', '@tag.rl', '@tag.sim', 'Sim-to-real'],
    },
    {
      id: 'hqac', group: 'ing', ico: 'HQ', at: 'ingenieria', tab: 'Quantum Actuator', title: 'Hybrid Quantum-Classical Actuator Control', kind: '@l2.cat', sum: '@l2.p',
      chips: [{ s: 'oss', t: U.oss }, 'ROS 2 Humble / Jazzy', 'QAOA ⇄ PID'],
      links: [{ k: 'gh', href: GH + 'Hybrid-Quantum-Actuator-Control' }],
      media: { lam: 1 },
      spec: [
        [L.platform, 'ROS 2 Humble (Ubuntu 22.04) · Jazzy (24.04)'],
        [L.ctrl, T('Nodo lifecycle: QAOA con respaldo PID automático', 'Lifecycle node: QAOA with automatic PID fallback', 'ライフサイクルノード：QAOA と自動 PID フォールバック', '生命周期节点：QAOA，并可自动回退到 PID')],
        [L.quantum, T('Qiskit Aer (opcional) · 2 qubits y 1 capa por defecto', 'Qiskit Aer (optional) · 2 qubits and 1 layer by default', 'Qiskit Aer（任意）· 既定は2量子ビット・1層', 'Qiskit Aer（可选）· 默认 2 个量子比特、1 层')],
        [T('Lazo', 'Loop', 'ループ', '回路'), T('100 Hz · saturación de 12 V', '100 Hz · 12 V saturation', '100 Hz · 12 V 飽和', '100 Hz · 12 V 饱和')],
        [T('Costo', 'Cost', 'コスト', '代价'), T('LQR con pesos Q y R configurables', 'LQR with configurable Q and R weights', '重み Q・R を設定できる LQR', '可配置 Q、R 权重的 LQR')],
        [L.metrics, 'RMSE · IAE · ISE'],
        [T('Reproducible', 'Reproducible', '再現性', '可复现'), 'Docker · devcontainer · CI'],
      ],
      metrics: [
        ['100 Hz', T('frecuencia del lazo de control', 'control-loop rate', '制御ループの周波数', '控制回路频率')],
        ['3', T('métricas de error: RMSE, IAE e ISE', 'error metrics: RMSE, IAE and ISE', '誤差指標：RMSE、IAE、ISE', '误差指标：RMSE、IAE 和 ISE')],
        ['2', T('distribuciones de ROS 2: Humble y Jazzy', 'ROS 2 distributions: Humble and Jazzy', 'ROS 2 ディストリビューション：Humble と Jazzy', 'ROS 2 发行版：Humble 与 Jazzy')],
      ],
      secs: [
        { h: H.arch, ul: [
          T('<b>Controlador híbrido:</b> QAOA con respaldo PID automático y transparente; el backend cuántico es opcional.', '<b>Hybrid controller:</b> QAOA with a transparent, automatic PID fallback; the quantum backend is optional.', '<b>ハイブリッド制御器：</b>QAOA と自動・透過的な PID フォールバック。量子バックエンドは任意。', '<b>混合控制器：</b>QAOA，并可自动、透明地回退到 PID；量子后端为可选。'),
          T('<b>Nodo lifecycle:</b> arranque determinista configure → activate; no publica comandos mientras está inactivo.', '<b>Lifecycle node:</b> deterministic configure → activate start-up; no commands are published while inactive.', '<b>ライフサイクルノード：</b>configure → activate の決定的な起動。非アクティブ時はコマンドを出さない。', '<b>生命周期节点：</b>确定性的 configure → activate 启动；未激活时不发布任何指令。'),
          T('<b>Interfaces estándar:</b> nav_msgs/Odometry, sensor_msgs/JointState, TF y diagnostic_msgs.', '<b>Standard interfaces:</b> nav_msgs/Odometry, sensor_msgs/JointState, TF and diagnostic_msgs.', '<b>標準インターフェース：</b>nav_msgs/Odometry、sensor_msgs/JointState、TF、diagnostic_msgs。', '<b>标准接口：</b>nav_msgs/Odometry、sensor_msgs/JointState、TF 和 diagnostic_msgs。'),
          T('<b>Interfaces propias:</b> mensajes RoverTelemetry y MotorState, servicios SetControlMode y OptimizeControl y la acción FollowVelocityProfile.', '<b>Custom interfaces:</b> RoverTelemetry and MotorState messages, SetControlMode and OptimizeControl services and the FollowVelocityProfile action.', '<b>独自インターフェース：</b>RoverTelemetry・MotorState メッセージ、SetControlMode・OptimizeControl サービス、FollowVelocityProfile アクション。', '<b>自定义接口：</b>RoverTelemetry 与 MotorState 消息、SetControlMode 与 OptimizeControl 服务，以及 FollowVelocityProfile 动作。'),
        ] },
        { h: H.valid, ul: [
          T('Telemetría a CSV y JSON con gráficas que comparan QAOA y PID.', 'Telemetry to CSV and JSON with plots comparing QAOA and PID.', 'テレメトリを CSV・JSON に記録し、QAOA と PID を比較するグラフを生成。', '遥测记录为 CSV 和 JSON，并生成 QAOA 与 PID 的对比图。'),
          T('Pruebas con pytest y linters de ament: flake8, pep257 y copyright.', 'Tests with pytest and the ament linters: flake8, pep257 and copyright.', 'pytest と ament のリンター（flake8、pep257、copyright）でテスト。', '使用 pytest 及 ament 检查工具（flake8、pep257、copyright）测试。'),
          T('CI en GitHub Actions con varias distribuciones de ROS 2.', 'GitHub Actions CI across several ROS 2 distributions.', '複数の ROS 2 ディストリビューションで GitHub Actions による CI。', '在 GitHub Actions 上针对多个 ROS 2 发行版运行 CI。'),
          T('URDF del rover de cuatro ruedas para verlo en RViz.', 'URDF of the four-wheel rover to view in RViz.', 'RViz で表示できる四輪ローバーの URDF。', '可在 RViz 中查看的四轮漫游车 URDF。'),
        ] },
        { h: H.loop, wide: true, steps: ['@l2.f1', '@l2.f2', '@l2.f3', '@l2.f4'], core: 1 },
      ],
      tags: ['ROS 2', 'Python', 'Qiskit Aer', 'QAOA', 'PID', 'LQR', 'URDF', 'RViz', 'Docker', 'pytest'],
      rel: ['kinetiq', 'cad-rover'],
    },
    {
      id: 'kinetiq', group: 'ing', ico: 'KQ', at: 'ingenieria', tab: 'KinetiQ Rover', title: 'KinetiQ Quantum Rover', kind: '@l3.cat', sum: '@l3.p',
      chips: [T('Firmware de investigación', 'Research firmware', '研究用ファームウェア', '科研固件'), 'ESP32', 'GPL-3.0'],
      links: [{ k: 'gh', href: GH + 'KinetiQ-Quantum-Rover' }],
      media: { lam: 1 },
      spec: [
        ['MCU', 'ESP32 · ESP32-WROOM-32'],
        ['Framework', 'ESP-IDF v5.0+'],
        [T('Tiempo real', 'Real time', 'リアルタイム', '实时'), T('FreeRTOS en los dos núcleos', 'FreeRTOS on both cores', '両コアで FreeRTOS', '双核运行 FreeRTOS')],
        [L.conn, 'micro-ROS · XRCE-DDS / UDP'],
        [L.algo, T('QIEA sobre un modelo QUBO / Ising', 'QIEA over a QUBO / Ising model', 'QUBO／イジングモデル上の QIEA', '基于 QUBO / 伊辛模型的 QIEA')],
        [T('Memoria', 'Memory', 'メモリ', '内存'), T('Asignación estática con heap_4 de FreeRTOS', 'Static allocation with FreeRTOS heap_4', 'FreeRTOS heap_4 による静的確保', '使用 FreeRTOS heap_4 的静态分配')],
        [L.license, 'GPL-3.0'],
      ],
      metrics: [
        ['45 KB', T('pico de RAM (reportado en el repositorio)', 'peak RAM (reported in the repository)', 'RAM のピーク（リポジトリ記載値）', '内存峰值（仓库中报告）')],
        ['~176.8 ms', T('latencia de convergencia, 38.3 % menor que A* en ESP32 (reportado)', 'convergence latency, 38.3% lower than A* on ESP32 (reported)', '収束時間。ESP32 上の A* より38.3%短い（記載値）', '收敛延迟，比 ESP32 上的 A* 低 38.3%（报告值）')],
        ['98.7 %', T('precisión del óptimo global (reportado)', 'global-optimum accuracy (reported)', '大域最適解の精度（記載値）', '全局最优精度（报告值）')],
      ],
      secs: [
        { h: H.arch, ul: [
          T('<b>Núcleo 0:</b> transporte micro-ROS XRCE-DDS por UDP, con prioridad alta.', '<b>Core 0:</b> high-priority micro-ROS XRCE-DDS transport over UDP.', '<b>コア0：</b>高優先度の micro-ROS XRCE-DDS（UDP）通信。', '<b>核心 0：</b>高优先级的 micro-ROS XRCE-DDS UDP 传输。'),
          T('<b>Núcleo 1:</b> calcula las penalizaciones de energía de Ising (solver QUBO) de forma asíncrona.', '<b>Core 1:</b> computes the Ising energy penalties (QUBO solver) asynchronously.', '<b>コア1：</b>イジングエネルギーのペナルティ（QUBO ソルバ）を非同期に計算。', '<b>核心 1：</b>异步计算伊辛能量惩罚项（QUBO 求解器）。'),
          T('<b>Sin memoria dinámica</b> dentro del lazo de rclc, lo que elimina la fragmentación del heap.', '<b>No dynamic allocation</b> inside the rclc loop, which removes heap fragmentation.', 'rclc ループ内で<b>動的メモリを使わず</b>、ヒープの断片化をなくす。', 'rclc 循环内<b>不进行动态内存分配</b>，消除堆碎片。'),
          T('<b>Colapso cuántico emulado</b> con el generador de números aleatorios verdadero del ESP32.', '<b>Emulated quantum collapse</b> using the ESP32’s true random number generator.', 'ESP32 の真性乱数生成器で<b>量子の収縮をエミュレート</b>。', '利用 ESP32 的真随机数发生器<b>模拟量子坍缩</b>。'),
          T('<b>Punto fijo</b> con tablas de seno y coseno en PROGMEM, sin usar la FPU.', '<b>Fixed-point</b> math with sine and cosine tables in PROGMEM, no FPU.', 'PROGMEM の正弦・余弦テーブルを使う<b>固定小数点演算</b>（FPU 不使用）。', '使用 PROGMEM 中正余弦表的<b>定点运算</b>，不依赖 FPU。'),
        ] },
        { h: H.ctx, p: T('Firmware que acompaña el artículo de investigación «Implementación de algoritmos de optimización de inspiración cuántica en nodos ESP32 vía micro-ROS para navegación autónoma de rovers en terrenos extremos».', 'Firmware accompanying the research paper “Implementation of Quantum-Inspired Optimization Algorithms on ESP32 Nodes via micro-ROS for Autonomous Rover Navigation in Extreme Terrains”.', '研究論文「極限地形における自律ローバー航行のための、micro-ROS 経由 ESP32 ノードへの量子インスパイアド最適化アルゴリズムの実装」に付随するファームウェア。', '配套研究论文《通过 micro-ROS 在 ESP32 节点上实现量子启发优化算法，用于极端地形中的漫游车自主导航》的固件。') },
        { h: H.flow, wide: true, steps: ['@l3.f1', '@l3.f2', '@l3.f3', '@l3.f4'], core: 2 },
      ],
      tags: ['C++', 'ESP-IDF', 'FreeRTOS', 'micro-ROS', 'QIEA', 'QUBO'],
      rel: ['cad-rover', 'axonr'],
    },
    {
      id: 'qspp', group: 'ing', ico: 'QS', at: 'ingenieria', tab: 'Swarm Planner', title: 'Quantum Swarm Path Planner', kind: '@l4.cat', sum: '@l4.p',
      chips: [{ s: 'oss', t: U.oss }, '@l4.chip', 'QAOA + A*'],
      links: [{ k: 'gh', href: GH + 'Quantum-Swarm-Path-Planner-QSPP-' }],
      media: { lam: 1 },
      spec: [
        [T('Enjambre', 'Swarm', '群れ', '集群'), T('50 a 200 robots simultáneos', '50 to 200 robots at once', '同時に50〜200台', '同时 50–200 台机器人')],
        [T('Codificación', 'Encoding', '符号化', '编码'), T('8 qubits por robot → 256 waypoints', '8 qubits per robot → 256 waypoints', 'ロボット1台あたり8量子ビット → 256ウェイポイント', '每台机器人 8 个量子比特 → 256 个航点')],
        [T('Circuito', 'Circuit', '回路', '电路'), T('QAOA de 5 a 10 capas', 'QAOA with 5 to 10 layers', '5〜10層の QAOA', '5–10 层 QAOA')],
        [T('Hamiltoniano', 'Hamiltonian', 'ハミルトニアン', '哈密顿量'), T('QUBO con términos Z y ZZ', 'QUBO with Z and ZZ terms', 'Z 項と ZZ 項を持つ QUBO', '含 Z 与 ZZ 项的 QUBO')],
        [T('Optimizador', 'Optimizer', 'オプティマイザ', '优化器'), 'COBYLA'],
        [T('Respaldo', 'Fallback', 'フォールバック', '回退'), T('A* si QAOA no converge', 'A* if QAOA doesn’t converge', 'QAOA が収束しない場合は A*', 'QAOA 不收敛时使用 A*')],
        [T('Simulador', 'Simulator', 'シミュレータ', '模拟器'), 'Qiskit Aer'],
      ],
      metrics: [
        ['50–200', T('robots por enjambre', 'robots per swarm', '群れあたりのロボット数', '每个集群的机器人数')],
        ['8', T('qubits por robot', 'qubits per robot', 'ロボットあたりの量子ビット', '每台机器人的量子比特')],
        ['7', T('métricas por ruta', 'metrics per route', 'ルートごとの評価指標', '每条路径的评估指标')],
        ['50+', T('pruebas con pytest', 'pytest tests', 'pytest のテスト', 'pytest 测试')],
      ],
      secs: [
        { h: H.why, p: T('La planificación de rutas para enjambres es un problema de optimización combinatoria NP-hard: el espacio de soluciones crece exponencialmente con cada robot. QAOA explora ese espacio y A* garantiza una ruta válida cuando no converge.', 'Swarm path planning is an NP-hard combinatorial optimization problem: the solution space grows exponentially with each robot. QAOA explores that space, and A* guarantees a valid route when it doesn’t converge.', '群れの経路計画は NP 困難な組合せ最適化問題で、ロボットが増えるほど解空間は指数的に広がります。QAOA がその空間を探索し、収束しない場合は A* が有効な経路を保証します。', '集群路径规划是 NP 难的组合优化问题：解空间随机器人数量呈指数增长。QAOA 负责探索该空间，不收敛时由 A* 保证得到有效路径。') },
        { h: H.metrics, ul: [
          T('<b>Distancia total</b> y <b>eficiencia</b> (distancia directa entre distancia recorrida).', '<b>Total distance</b> and <b>efficiency</b> (direct distance over travelled distance).', '<b>総距離</b>と<b>効率</b>（直線距離 ÷ 走行距離）。', '<b>总距离</b>与<b>效率</b>（直线距离 ÷ 实际行驶距离）。'),
          T('<b>Energía</b> según la distancia y la carga de cada robot.', '<b>Energy</b> based on each robot’s distance and payload.', '各ロボットの距離と積載量に基づく<b>エネルギー</b>。', '根据每台机器人的距离与载荷计算的<b>能耗</b>。'),
          T('<b>Colisiones</b> con obstáculos y entre robots.', '<b>Collisions</b> with obstacles and between robots.', '障害物との<b>衝突</b>とロボット同士の衝突。', '与障碍物及机器人之间的<b>碰撞</b>。'),
          T('<b>Suavidad</b> de la ruta y <b>tiempo</b> de planificación cuántico y clásico.', 'Route <b>smoothness</b> and quantum plus classical planning <b>time</b>.', '経路の<b>滑らかさ</b>と、量子・古典の計画<b>時間</b>。', '路径<b>平滑度</b>以及量子与经典规划<b>时间</b>。'),
        ] },
        { h: H.flow, wide: true, steps: ['@l4.f1', '@l4.f2', '@l4.f3', '@l4.f4'], core: 1 },
      ],
      tags: ['Python', 'Qiskit Aer', 'QAOA', 'COBYLA', 'A*', 'NetworkX', 'Matplotlib', 'pytest'],
    },
    {
      id: 'qwos', group: 'ing', ico: 'QW', at: 'ingenieria', tab: 'QWOS', title: '@l5.h', kind: '@l5.cat', sum: '@l5.p',
      chips: ['@l5.chip', 'HER-DS1', 'MX/A/2025/012269'],
      links: [
        { k: 'gh', href: GH + 'Quantum-Water-Optimization-System-QWOS-Optimizaci-n-Cu-ntica-del-Sistema-de-Desalinizaci-n-HER-DS1', t: 'QWOS' },
        { k: 'gh', href: GH + 'quantum-hydro-core', t: 'QuantumHydroCore' },
      ],
      media: { lam: 1 },
      spec: [
        [T('Planta', 'Plant', 'プラント', '装置'), T('HER-DS1: desalinización por hidrogel con cero descarga líquida', 'HER-DS1: hydrogel desalination with zero liquid discharge', 'HER-DS1：液体排出ゼロのハイドロゲル淡水化', 'HER-DS1：零液体排放的水凝胶淡化')],
        [T('Variables', 'Variables', '変数', '变量'), T('Voltaje, caudal, temperatura, tiempo de ciclo, espesor del hidrogel, separación de electrodos y pH', 'Voltage, flow rate, temperature, cycle time, hydrogel thickness, electrode gap and pH', '電圧、流量、温度、サイクル時間、ハイドロゲル厚さ、電極間隔、pH', '电压、流量、温度、周期时间、水凝胶厚度、电极间距和 pH')],
        [T('Circuito', 'Circuit', '回路', '电路'), T('4 qubits por variable · 28 qubits', '4 qubits per variable · 28 qubits', '変数あたり4量子ビット · 計28量子ビット', '每个变量 4 个量子比特 · 共 28 个')],
        [T('Iones (VQE)', 'Ions (VQE)', 'イオン（VQE）', '离子（VQE）'), 'Na⁺ · Cl⁻ · Mg²⁺ · Ca²⁺ · K⁺ · SO₄²⁻'],
        [T('Control', 'Control', '制御', '控制'), T('QMPC que reoptimiza cada 30 s', 'QMPC that re-optimizes every 30 s', '30秒ごとに再最適化する QMPC', '每 30 秒重新优化的 QMPC')],
        [T('Patente', 'Patent', '特許', '专利'), 'MX/A/2025/012269'],
      ],
      metrics: [
        ['−45 %', T('energía: de 4.0 a 2.2 kWh/m³ (objetivo)', 'energy: from 4.0 to 2.2 kWh/m³ (target)', 'エネルギー：4.0 → 2.2 kWh/m³（目標）', '能耗：4.0 → 2.2 kWh/m³（目标）')],
        ['99.8 %', T('pureza del agua, con base de 98.5 % (objetivo)', 'water purity, from a 98.5% baseline (target)', '水の純度。基準は98.5%（目標）', '水纯度，基准为 98.5%（目标）')],
        ['−33 %', T('tiempo de ciclo: de 20 a 13.4 min (objetivo)', 'cycle time: from 20 to 13.4 min (target)', 'サイクル時間：20 → 13.4分（目標）', '周期时间：20 → 13.4 分钟（目标）')],
        ['−39 %', T('costo: de $0.85 a $0.52 por m³ (objetivo)', 'cost: from $0.85 to $0.52 per m³ (target)', 'コスト：1 m³あたり $0.85 → $0.52（目標）', '成本：每立方米 $0.85 → $0.52（目标）')],
      ],
      secs: [
        { h: H.modules, ul: [
          T('<b>QAOA:</b> encuentra los puntos de operación de voltaje, caudal, temperatura y tiempo de ciclo.', '<b>QAOA:</b> finds the voltage, flow-rate, temperature and cycle-time set-points.', '<b>QAOA：</b>電圧・流量・温度・サイクル時間の運転点を探索。', '<b>QAOA：</b>求解电压、流量、温度和周期时间的工作点。'),
          T('<b>VQE:</b> calcula la energía de adsorción de cada ion en el hidrogel.', '<b>VQE:</b> computes each ion’s adsorption energy in the hydrogel.', '<b>VQE：</b>ハイドロゲルにおける各イオンの吸着エネルギーを計算。', '<b>VQE：</b>计算每种离子在水凝胶中的吸附能。'),
          T('<b>QMPC:</b> control predictivo que ajusta los parámetros ante cambios de salinidad.', '<b>QMPC:</b> predictive control that adjusts the parameters as salinity changes.', '<b>QMPC：</b>塩分濃度の変化に合わせてパラメータを調整する予測制御。', '<b>QMPC：</b>随盐度变化调整参数的预测控制。'),
          T('<b>Simulador híbrido:</b> calibración VQE → optimización QAOA → simulación de la planta con EDO.', '<b>Hybrid simulator:</b> VQE calibration → QAOA optimization → ODE plant simulation.', '<b>ハイブリッドシミュレータ：</b>VQE 校正 → QAOA 最適化 → ODE によるプラント模擬。', '<b>混合模拟器：</b>VQE 标定 → QAOA 优化 → 基于常微分方程的装置仿真。'),
          T('<b>Benchmarks</b> contra búsqueda en rejilla, búsqueda aleatoria, Nelder–Mead, evolución diferencial y recocido simulado.', '<b>Benchmarks</b> against grid search, random search, Nelder–Mead, differential evolution and simulated annealing.', 'グリッドサーチ、ランダムサーチ、Nelder–Mead、差分進化、焼きなまし法との<b>ベンチマーク</b>。', '与网格搜索、随机搜索、Nelder–Mead、差分进化和模拟退火进行<b>对比测试</b>。'),
        ] },
        { h: H.obj, p: T('Minimiza <i>w<sub>E</sub>·E(x) − w<sub>P</sub>·P(x) + w<sub>C</sub>·ΔC(x)</i>: energía, pureza del agua y suavidad del control. QuantumHydroCore usa VQE para diseñar los filtros moleculares.', 'Minimizes <i>w<sub>E</sub>·E(x) − w<sub>P</sub>·P(x) + w<sub>C</sub>·ΔC(x)</i>: energy, water purity and control smoothness. QuantumHydroCore uses VQE to design the molecular filters.', '<i>w<sub>E</sub>·E(x) − w<sub>P</sub>·P(x) + w<sub>C</sub>·ΔC(x)</i> を最小化：エネルギー、水の純度、制御の滑らかさ。QuantumHydroCore は VQE で分子フィルターを設計します。', '最小化 <i>w<sub>E</sub>·E(x) − w<sub>P</sub>·P(x) + w<sub>C</sub>·ΔC(x)</i>：能耗、水纯度和控制平滑度。QuantumHydroCore 使用 VQE 设计分子过滤器。') },
        { h: H.flow, wide: true, steps: ['@l5.f1', '@l5.f2', '@l5.f3', '@l5.f4'], core: 1 },
      ],
      tags: ['Python', 'Qiskit', 'QAOA', 'VQE', 'QMPC', '@tag.mpc'],
      rel: ['herds', 'cad-herds'],
    },
    {
      id: 'agrobot', group: 'ing', ico: 'AG', at: 'ingenieria', tab: 'QuantumAgroBot', title: 'QuantumAgroBot', kind: '@l6.cat', sum: '@l6.p',
      chips: [{ s: 'award', t: 'InnovaTecNM 2026' }, 'v1.0.0', T('IA + cuántica', 'AI + quantum', 'AI＋量子', 'AI + 量子')],
      links: [{ k: 'gh', href: GH + 'QuantumAgroBot' }],
      media: { lam: 1 },
      spec: [
        [L.contest, T('InnovaTecNM 2026 · Tecnológico Nacional de México', 'InnovaTecNM 2026 · Tecnológico Nacional de México', 'InnovaTecNM 2026 · メキシコ国立工科大学', 'InnovaTecNM 2026 · 墨西哥国立技术学院')],
        [T('Imagen', 'Imaging', 'イメージング', '成像'), T('Multiespectral de 5 bandas (MicaSense RedEdge-MX) y térmica FLIR', '5-band multispectral (MicaSense RedEdge-MX) and FLIR thermal', '5バンドのマルチスペクトル（MicaSense RedEdge-MX）と FLIR 熱画像', '5 波段多光谱（MicaSense RedEdge-MX）与 FLIR 热成像')],
        [T('Índices', 'Indices', '植生指数', '植被指数'), 'NDVI · GNDVI · EVI · NDRE · SAVI'],
        [T('Cómputo', 'Compute', '演算', '计算'), 'NVIDIA Jetson Orin'],
        [L.ai, T('Ensamble de 4 modelos: YOLOv8x, ResNet-50, StressCNN y U-Net', 'Ensemble of 4 models: YOLOv8x, ResNet-50, StressCNN and U-Net', '4モデルのアンサンブル：YOLOv8x、ResNet-50、StressCNN、U-Net', '4 模型集成：YOLOv8x、ResNet-50、StressCNN 和 U-Net')],
        [L.quantum, T('QAOA para rutas · VQE para la propagación · QMPC para pesticidas', 'QAOA for routes · VQE for spread · QMPC for pesticides', 'QAOA で経路 · VQE で拡散予測 · QMPC で農薬最適化', 'QAOA 规划路线 · VQE 预测传播 · QMPC 优化农药')],
      ],
      metrics: [
        ['14', T('días antes de los síntomas visibles (objetivo)', 'days before visible symptoms (target)', '目に見える症状より前の日数（目標）', '早于可见症状的天数（目标）')],
        ['94.7 %', T('precisión del motor de predicción (reportado)', 'prediction-engine accuracy (reported)', '予測エンジンの精度（記載値）', '预测引擎准确率（报告值）')],
        ['42', T('enfermedades en la base de clasificación', 'diseases in the classification database', '分類データベースの病害数', '分类库中的病害种类')],
        ['−60 %', T('de pesticidas con tratamiento por zona (objetivo)', 'pesticide use with per-zone treatment (target)', 'ゾーン別処理による農薬の削減（目標）', '分区处理减少的农药用量（目标）')],
      ],
      secs: [
        { h: H.ai, ul: [
          T('<b>YOLOv8x:</b> detección de objetos en 11 clases.', '<b>YOLOv8x:</b> object detection across 11 classes.', '<b>YOLOv8x：</b>11クラスの物体検出。', '<b>YOLOv8x：</b>11 类目标检测。'),
          T('<b>ResNet-50:</b> clasificación de 42 enfermedades de tomate, maíz, trigo, papa, uva, cítricos, café y más.', '<b>ResNet-50:</b> classification of 42 diseases in tomato, corn, wheat, potato, grape, citrus, coffee and more.', '<b>ResNet-50：</b>トマト、トウモロコシ、小麦、ジャガイモ、ブドウ、柑橘、コーヒーなど42種の病害を分類。', '<b>ResNet-50：</b>对番茄、玉米、小麦、马铃薯、葡萄、柑橘、咖啡等 42 种病害进行分类。'),
          T('<b>StressCNN:</b> arquitectura propia con atención espectral que detecta estrés antes de los síntomas.', '<b>StressCNN:</b> an original architecture with spectral attention that detects stress before symptoms appear.', '<b>StressCNN：</b>スペクトル注意機構を持つ独自アーキテクチャで、症状が出る前のストレスを検出。', '<b>StressCNN：</b>带光谱注意力机制的原创架构，可在症状出现前检测胁迫。'),
          T('<b>U-Net:</b> segmentación semántica del cultivo en 5 clases.', '<b>U-Net:</b> semantic segmentation of the crop into 5 classes.', '<b>U-Net：</b>作物を5クラスにセマンティックセグメンテーション。', '<b>U-Net：</b>将作物语义分割为 5 类。'),
        ] },
        { h: H.q, ul: [
          T('<b>QAOA:</b> optimiza la ruta de tratamiento como un problema del viajero (TSP).', '<b>QAOA:</b> optimizes the treatment route as a traveling-salesman problem (TSP).', '<b>QAOA：</b>処理ルートを巡回セールスマン問題（TSP）として最適化。', '<b>QAOA：</b>将处理路线作为旅行商问题（TSP）进行优化。'),
          T('<b>VQE:</b> modela la propagación de la enfermedad (SIR) con un hamiltoniano.', '<b>VQE:</b> models disease spread (SIR) with a Hamiltonian.', '<b>VQE：</b>病害の拡散（SIR）をハミルトニアンでモデル化。', '<b>VQE：</b>用哈密顿量模拟病害传播（SIR）。'),
          T('<b>QMPC:</b> ajusta la dosis de pesticida por zona.', '<b>QMPC:</b> adjusts the pesticide dose per zone.', '<b>QMPC：</b>ゾーンごとに農薬の量を調整。', '<b>QMPC：</b>按区域调整农药剂量。'),
        ] },
        { h: H.flow, wide: true, steps: ['@l6.f1', '@l6.f2', '@l6.f3', '@l6.f4'], core: 2 },
      ],
      tags: ['Python', 'PyTorch', 'YOLOv8', 'ResNet-50', 'U-Net', 'Qiskit', 'NVIDIA Jetson Orin'],
    },
    {
      id: 'sim-biped', sim: 'biped', group: 'sim', ico: 'BP', at: 'simlab', kind: SIM.kind,
      tab: T('Humanoide bípedo', 'Bipedal humanoid', '二足ヒューマノイド', '双足人形机器人'),
      title: T('Humanoide bípedo', 'Bipedal humanoid', '二足歩行ヒューマノイド', '双足人形机器人'),
      sum: T('Marcha por fase con cinemática inversa analítica en cada pierna, balanceo lateral del tronco y brazos en contrafase. Si lo empujas, un lazo resorte-amortiguador regresa el tronco al centro.',
        'Phase-based gait with analytic inverse kinematics on each leg, lateral torso sway and counter-swinging arms. If you push it, a spring-damper loop brings the torso back to center.',
        '各脚の解析的逆運動学による位相ベースの歩行、胴体の横揺れ、逆位相の腕振り。押すと、ばね・ダンパのループが胴体を中心に戻します。',
        '基于相位的步态，每条腿使用解析逆运动学，躯干横向摆动，手臂反相摆动。推它时，弹簧-阻尼回路会把躯干拉回中心。'),
      chips: [SIM.live, T('19 GDL', '19 DOF', '19 自由度', '19 自由度'), 'IK'],
      links: [{ k: 'live', href: '#simlab', sim: 'biped', t: SIM.open }],
      media: { img: ['sim/biped.webp', 1200, 675, '', T('Humanoide bípedo caminando en el laboratorio simulado', 'Bipedal humanoid walking in the simulated lab', 'シミュレーションのラボを歩く二足ヒューマノイド', '在仿真实验室中行走的双足人形机器人')], cap: SIM.cap },
      spec: [
        [SIM.model, T('Humanoide de 19 GDL', '19-DOF humanoid', '19自由度のヒューマノイド', '19 自由度人形机器人')],
        [SIM.gait, T('Ciclo de 1.05 s · 60 % en apoyo · 0.50 m/s', '1.05 s cycle · 60% stance · 0.50 m/s', '周期 1.05 s · 立脚 60% · 0.50 m/s', '周期 1.05 s · 支撑相 60% · 0.50 m/s')],
        [SIM.ctrl, T('IK analítica de 2 eslabones por pierna y resorte-amortiguador en el tronco', 'Analytic 2-link IK per leg and a spring-damper on the torso', '脚ごとの解析的2リンク IK と胴体のばね・ダンパ', '每条腿的解析两连杆 IK，加躯干弹簧-阻尼')],
        [SIM.sens, SIM.head],
        [L.platform, SIM.plat],
        [SIM.flow, 'ROS 2 · Isaac Sim · PyBullet'],
        [L.note, SIM.note],
      ],
      metrics: [['19', SIM.m.dof], ['1.05 s', SIM.m.cycle], ['60 %', SIM.m.stance], ['0.50 m/s', SIM.m.speed]],
      secs: [
        { h: H.how, ul: [
          T('Cada pie sigue una trayectoria por fase: avanza en línea recta durante el apoyo y en arco durante el vuelo.', 'Each foot follows a phase-based path: a straight line during stance and an arc during swing.', '各足は位相に沿った軌道をたどります。立脚期は直線、遊脚期は弧を描きます。', '每只脚沿相位轨迹运动：支撑相走直线，摆动相走弧线。'),
          T('La IK analítica convierte la posición de cada pie en ángulos de cadera y rodilla.', 'Analytic IK turns each foot position into hip and knee angles.', '解析的 IK が足の位置を股関節と膝の角度に変換します。', '解析 IK 将每只脚的位置换算成髋关节和膝关节角度。'),
          T('El tronco se balancea hacia el pie de apoyo y los brazos se mueven en contrafase con las piernas.', 'The torso sways toward the stance foot and the arms swing in counter-phase with the legs.', '胴体は立脚側へ揺れ、腕は脚と逆位相で振られます。', '躯干向支撑脚一侧摆动，手臂与腿反相摆动。'),
          T('Un empujón desplaza el tronco; el resorte-amortiguador lo regresa al centro sin detener la marcha.', 'A push displaces the torso; the spring-damper brings it back to center without stopping the gait.', '押されると胴体がずれますが、ばね・ダンパが歩行を止めずに中心へ戻します。', '推一下会使躯干偏移；弹簧-阻尼在不中断步态的情况下把它拉回中心。'),
        ] },
        { h: SIM.topics, ul: [SIM.legs, SIM.imu, SIM.odom, SIM.cam] },
        { h: H.try, wide: true, p: SIM.tryWalk },
      ],
      tags: ['ROS 2', 'Isaac Sim', 'PyBullet', 'Three.js', 'IK', '@tag.sim'],
      rel: ['sim-duck', 'sim-dog', 'sim-rover', 'aiphysics'],
    },
    {
      id: 'sim-duck', sim: 'duck', group: 'sim', ico: 'MD', at: 'simlab', kind: SIM.kind, tab: 'MicroDuck', title: 'MicroDuck',
      sum: T('Bípedo pequeño con piernas digitígradas: la rodilla dobla hacia atrás, como en las aves. Camina contoneándose y mantiene la cabeza nivelada mientras sigue al objetivo más cercano.',
        'A small biped with digitigrade legs: the knee bends backward, like a bird’s. It waddles while keeping its head level and tracking the nearest target.',
        '趾行性の脚を持つ小型二足ロボット。膝は鳥のように後ろへ曲がります。体を揺らして歩きながら、頭を水平に保って最も近い対象を追います。',
        '腿部为趾行式的小型双足机器人：膝盖像鸟一样向后弯。它摇摆前行，头部保持水平并跟踪最近的目标。'),
      chips: [SIM.live, T('14 GDL', '14 DOF', '14 自由度', '14 自由度'), T('Digitígrado', 'Digitigrade', '趾行性', '趾行式')],
      links: [{ k: 'live', href: '#simlab', sim: 'duck', t: SIM.open }],
      media: { img: ['sim/duck.webp', 1200, 675, '', T('MicroDuck caminando en el laboratorio simulado', 'MicroDuck walking in the simulated lab', 'シミュレーションのラボを歩く MicroDuck', '在仿真实验室中行走的 MicroDuck')], cap: SIM.cap },
      spec: [
        [SIM.model, T('Bípedo digitígrado de 14 GDL', '14-DOF digitigrade biped', '14自由度の趾行性二足ロボット', '14 自由度趾行式双足机器人')],
        [SIM.gait, T('Ciclo de 0.46 s · 56 % en apoyo · 0.20 m/s', '0.46 s cycle · 56% stance · 0.20 m/s', '周期 0.46 s · 立脚 56% · 0.20 m/s', '周期 0.46 s · 支撑相 56% · 0.20 m/s')],
        [SIM.ctrl, T('IK con la rodilla hacia atrás y cabeza estabilizada que sigue al objetivo más cercano', 'IK with a backward-bending knee and a stabilized head that tracks the nearest target', '後ろに曲がる膝の IK と、最も近い対象を追う安定化された頭部', '膝盖向后弯的 IK，头部稳定并跟踪最近的目标')],
        [SIM.sens, SIM.head],
        [L.platform, SIM.plat],
        [SIM.flow, 'ROS 2 · PyBullet · Webots'],
        [L.note, SIM.note],
      ],
      metrics: [['14', SIM.m.dof], ['0.46 s', SIM.m.cycle], ['56 %', SIM.m.stance], ['0.20 m/s', SIM.m.speed]],
      secs: [
        { h: H.how, ul: [
          T('Piernas digitígradas: la rodilla dobla hacia atrás, como en las aves.', 'Digitigrade legs: the knee bends backward, as in birds.', '趾行性の脚：鳥と同じく膝が後ろへ曲がります。', '趾行式腿：膝盖像鸟一样向后弯。'),
          T('Pasos cortos y rápidos con un contoneo lateral del cuerpo.', 'Short, quick steps with a lateral waddle of the body.', '体を左右に揺らしながら、短く速い歩幅で歩きます。', '步幅短而快，身体左右摇摆。'),
          T('La cabeza compensa la inclinación del cuerpo para mantenerse nivelada y gira hacia el objetivo más cercano.', 'The head compensates for body tilt to stay level and turns toward the nearest target.', '頭は胴体の傾きを打ち消して水平を保ち、最も近い対象の方へ向きます。', '头部补偿身体倾斜以保持水平，并转向最近的目标。'),
          T('Al empujarlo, un resorte-amortiguador regresa el cuerpo a su posición.', 'When pushed, a spring-damper returns the body to its position.', '押されると、ばね・ダンパが胴体を元の位置へ戻します。', '被推时，弹簧-阻尼将身体拉回原位。'),
        ] },
        { h: SIM.topics, ul: [SIM.legs, SIM.imu, SIM.odom, SIM.cam] },
        { h: H.try, wide: true, p: SIM.tryWalk },
      ],
      tags: ['ROS 2', 'PyBullet', 'Webots', 'Three.js', 'IK', '@tag.sim'],
      rel: ['sim-biped', 'sim-dog', 'sim-rover'],
    },
    {
      id: 'sim-dog', sim: 'dog', group: 'sim', ico: 'DG', at: 'simlab', kind: SIM.kind,
      tab: T('Perro robot', 'Robot dog', 'ロボット犬', '机器狗'),
      title: T('Perro robot', 'Robot dog', '四足ロボット犬', '四足机器狗'),
      sum: T('Cuadrúpedo de 12 articulaciones con trote diagonal: abducción, cadera y rodilla por pata, resueltas con IK. Un LiDAR 3D de 16 anillos barre el entorno y una cámara frontal alimenta la visión.',
        'A 12-joint quadruped with a diagonal trot: abduction, hip and knee per leg, solved with IK. A 16-ring 3D LiDAR scans the surroundings and a front camera feeds the vision pipeline.',
        '12関節の四足ロボットで、対角トロットで歩行。各脚の外転・股・膝を IK で解きます。16リングの3D LiDAR が周囲をスキャンし、前方カメラが画像処理に映像を送ります。',
        '12 关节四足机器人，采用对角小跑步态：每条腿的外展、髋和膝由 IK 求解。16 线 3D LiDAR 扫描环境，前置相机为视觉流程提供图像。'),
      chips: [SIM.live, T('12 GDL', '12 DOF', '12 自由度', '12 自由度'), 'LiDAR 3D'],
      links: [{ k: 'live', href: '#simlab', sim: 'dog', t: SIM.open }],
      media: { img: ['sim/dog.webp', 1200, 675, '', T('Perro robot trotando con la nube de puntos del LiDAR 3D', 'Robot dog trotting with its 3D LiDAR point cloud', '3D LiDAR の点群とともにトロットするロボット犬', '带 3D LiDAR 点云小跑的机器狗')], cap: T('Los anillos azules son la nube de puntos del LiDAR 3D, coloreada por distancia', 'The blue rings are the 3D LiDAR point cloud, colored by distance', '青いリングは距離で色分けした 3D LiDAR の点群です', '蓝色圆环是按距离着色的 3D LiDAR 点云') },
      spec: [
        [SIM.model, T('Cuadrúpedo de 12 GDL: abducción, cadera y rodilla por pata', '12-DOF quadruped: abduction, hip and knee per leg', '12自由度の四足：各脚に外転・股・膝', '12 自由度四足：每条腿外展、髋、膝')],
        [SIM.gait, T('Trote diagonal · ciclo de 0.5 s · 55 % en apoyo · 0.60 m/s', 'Diagonal trot · 0.5 s cycle · 55% stance · 0.60 m/s', '対角トロット · 周期 0.5 s · 立脚 55% · 0.60 m/s', '对角小跑 · 周期 0.5 s · 支撑相 55% · 0.60 m/s')],
        [SIM.ctrl, T('IK por pata y resorte-amortiguador en el cuerpo', 'Per-leg IK and a spring-damper on the body', '脚ごとの IK と胴体のばね・ダンパ', '每条腿 IK，机身弹簧-阻尼')],
        [SIM.sens, T('LiDAR 3D de 16 anillos (±15°, 360 haces por vuelta, 10 Hz), cámara frontal e IMU', '16-ring 3D LiDAR (±15°, 360 beams per turn, 10 Hz), front camera and IMU', '16リングの3D LiDAR（±15°、1周360ビーム、10 Hz）、前方カメラ、IMU', '16 线 3D LiDAR（±15°，每圈 360 束，10 Hz）、前置相机与 IMU')],
        [L.platform, SIM.plat],
        [SIM.flow, 'ROS 2 · Gazebo · Isaac Sim · OpenCV'],
        [L.note, SIM.note],
      ],
      metrics: [
        ['12', SIM.m.dof],
        ['16', T('anillos del LiDAR 3D', '3D LiDAR rings', '3D LiDAR のリング数', '3D LiDAR 线数')],
        ['5,760', T('haces por barrido', 'beams per sweep', '1回のスキャンのビーム数', '每次扫描的光束数')],
        ['0.60 m/s', T('velocidad de trote', 'trotting speed', 'トロット速度', '小跑速度')],
      ],
      secs: [
        { h: H.how, ul: [
          T('Trote diagonal: cada par de patas opuestas se mueve a la vez.', 'Diagonal trot: each pair of opposite legs moves together.', '対角トロット：対角の脚のペアが同時に動きます。', '对角小跑：每对对角腿同时移动。'),
          T('La IK resuelve cadera y rodilla de cada pata a partir de la posición del pie.', 'IK solves each leg’s hip and knee from the foot position.', 'IK が足の位置から各脚の股関節と膝を求めます。', 'IK 根据足端位置求解每条腿的髋与膝。'),
          T('Un empujón desplaza el cuerpo; el resorte-amortiguador lo regresa sin dejar de trotar.', 'A push displaces the body; the spring-damper brings it back while it keeps trotting.', '押されると胴体がずれますが、トロットを続けたままばね・ダンパが戻します。', '推一下机身会偏移；弹簧-阻尼在继续小跑的同时把它拉回。'),
          T('El LiDAR lanza 16 anillos entre −15° y +15°: los que pegan en el piso dibujan círculos alrededor del robot y los obstáculos los cortan.', 'The LiDAR casts 16 rings between −15° and +15°: those that hit the floor draw circles around the robot, and obstacles cut through them.', 'LiDAR は −15°〜+15° に16本のリングを照射します。床に当たったビームはロボットの周りに円を描き、障害物がそれを遮ります。', 'LiDAR 在 −15° 到 +15° 之间发出 16 线光束：打到地面的光束在机器人周围形成圆环，障碍物会将其截断。'),
        ] },
        { h: SIM.topics, ul: [
          T('<code>/points</code>: nube de puntos 3D del LiDAR, coloreada por distancia.', '<code>/points</code>: 3D LiDAR point cloud, colored by distance.', '<code>/points</code>：距離で色分けした 3D LiDAR の点群。', '<code>/points</code>：按距离着色的 3D LiDAR 点云。'),
          T('<code>/joint_states</code>: rodilla de cada pata.', '<code>/joint_states</code>: knee of each leg.', '<code>/joint_states</code>：各脚の膝。', '<code>/joint_states</code>：每条腿的膝关节。'),
          SIM.imu, SIM.odom, SIM.cam,
        ] },
        { h: H.try, wide: true, p: T('En el laboratorio puedes empujarlo, pausarlo, girar la cámara arrastrando y activar la visión, la nube de puntos del LiDAR y los ejes TF.', 'In the lab you can push it, pause it, drag to orbit the camera and toggle the vision view, the LiDAR point cloud and the TF axes.', 'ラボでは、押す、一時停止する、ドラッグでカメラを回す、ビジョン表示・LiDAR の点群・TF 軸を切り替える、といった操作ができます。', '在实验室中，你可以推它、暂停、拖动旋转相机，并切换视觉画面、LiDAR 点云和 TF 坐标轴。') },
      ],
      tags: ['ROS 2', 'Gazebo', 'Isaac Sim', 'OpenCV', 'Three.js', 'LiDAR', 'IK'],
      rel: ['sim-rover', 'sim-biped', 'sim-duck'],
    },
    {
      id: 'sim-rover', sim: 'rover', group: 'sim', ico: 'RV', at: 'simlab', kind: SIM.kind,
      tab: T('Rover marciano', 'Mars rover', '火星ローバー', '火星车'),
      title: T('Rover marciano', 'Mars rover', '火星ローバー', '火星车'),
      sum: T('Suspensión rocker-bogie sobre terreno irregular, dirección en las cuatro esquinas y una ruta planeada hasta cada muestra. Al llegar, el brazo planea su trayectoria, toma la muestra y la guarda.',
        'Rocker-bogie suspension on rough terrain, four-corner steering and a planned route to each sample. On arrival, the arm plans its trajectory, picks up the sample and stores it.',
        '凹凸地形を走るロッカー・ボギー式サスペンション、四隅の操舵、各サンプルまでの計画経路。到着するとアームが軌道を計画し、サンプルを採取して格納します。',
        '摇臂-转向架悬架行驶于崎岖地形，四角转向，并规划到每个样本的路线。到达后，机械臂规划轨迹，拾取样本并收纳。'),
      chips: [SIM.live, T('21 GDL', '21 DOF', '21 自由度', '21 自由度'), 'Rocker-bogie'],
      links: [{ k: 'live', href: '#simlab', sim: 'rover', t: SIM.open }],
      media: { img: ['sim/rover.webp', 1200, 675, '', T('Rover marciano con su brazo sobre el terreno simulado', 'Mars rover with its arm on the simulated terrain', 'シミュレーションの地形を走るアーム付き火星ローバー', '在仿真地形上带机械臂的火星车')], cap: T('Terreno procedural con rocas: los puntos azules son el LiDAR 2D y la línea naranja, la trayectoria planeada del brazo', 'Procedural terrain with rocks: the blue dots are the 2D LiDAR and the orange line is the planned arm trajectory', '岩のある手続き型の地形：青い点は 2D LiDAR、オレンジの線はアームの計画軌道です', '程序化生成的岩石地形：蓝点是 2D LiDAR，橙线是机械臂的规划轨迹') },
      spec: [
        [SIM.model, T('6 ruedas, 4 con dirección, y brazo de 4 GDL con pinza (21 GDL en total)', '6 wheels, 4 of them steered, and a 4-DOF arm with a gripper (21 DOF in total)', '6輪（うち4輪が操舵）と、グリッパ付き4自由度アーム（合計21自由度）', '6 个车轮（4 个可转向）和带夹爪的 4 自由度机械臂（共 21 自由度）')],
        [T('Movilidad', 'Mobility', '走行', '移动'), T('Rocker-bogie · dirección en las 4 esquinas · 0.32 m/s', 'Rocker-bogie · four-corner steering · 0.32 m/s', 'ロッカー・ボギー · 四隅操舵 · 0.32 m/s', '摇臂-转向架 · 四角转向 · 0.32 m/s')],
        [T('Navegación', 'Navigation', 'ナビゲーション', '导航'), T('Ruta planeada hasta la siguiente muestra, al estilo Nav2', 'Planned route to the next sample, Nav2-style', '次のサンプルまでの計画経路（Nav2 スタイル）', '规划到下一个样本的路线（Nav2 风格）')],
        [T('Manipulación', 'Manipulation', 'マニピュレーション', '操作'), T('IK con la pinza vertical y trayectoria planeada antes de moverse, al estilo MoveIt', 'IK with a vertical gripper and a trajectory planned before moving, MoveIt-style', 'グリッパを垂直に保つ IK と、動く前に計画する軌道（MoveIt スタイル）', '夹爪保持竖直的 IK，运动前先规划轨迹（MoveIt 风格）')],
        [SIM.sens, T('LiDAR 2D (360 haces, 10 Hz), cámara de navegación con pan/tilt e IMU', '2D LiDAR (360 beams, 10 Hz), pan/tilt navigation camera and IMU', '2D LiDAR（360ビーム、10 Hz）、パン・チルト式ナビカメラ、IMU', '2D LiDAR（360 束，10 Hz）、云台导航相机与 IMU')],
        [L.platform, SIM.plat],
        [SIM.flow, 'ROS 2 · Gazebo · MoveIt · OpenCV'],
        [L.note, SIM.note],
      ],
      metrics: [
        ['21', SIM.m.dof],
        ['6', T('ruedas, 4 con dirección', 'wheels, 4 of them steered', '輪（うち4輪が操舵）', '个车轮，其中 4 个可转向')],
        ['8', T('pasos por toma de muestra', 'steps per sample pickup', 'サンプル採取1回のステップ数', '每次采样的步骤数')],
        ['0.32 m/s', SIM.m.speed],
      ],
      secs: [
        { h: H.how, ul: [
          T('Rocker-bogie: el balancín y el bogie de cada lado se acomodan al terreno en cada cuadro, y el chasis toma el promedio de ambos lados, como con la barra diferencial.', 'Rocker-bogie: each side’s rocker and bogie adapt to the terrain every frame, and the chassis takes the average of both sides, as the differential bar does.', 'ロッカー・ボギー：左右のロッカーとボギーが毎フレーム地形に合わせて動き、車体はディファレンシャルバーのように左右の平均の姿勢をとります。', '摇臂-转向架：每侧的摇臂和转向架每帧都贴合地形，车身取两侧的平均姿态，与差速杆的作用一样。'),
          T('Dirección en las 4 esquinas según la curvatura de la ruta.', 'Four-corner steering that follows the curvature of the route.', '経路の曲率に合わせた四隅操舵。', '四角转向随路线曲率调整。'),
          T('La ruta, al estilo Nav2, llega hasta la pose de parada frente a cada muestra; la meta se marca en el suelo.', 'The Nav2-style route runs to the stopping pose in front of each sample; the goal is marked on the ground.', 'Nav2 スタイルの経路は各サンプル手前の停止姿勢まで続き、ゴールは地面に表示されます。', 'Nav2 风格的路线通往每个样本前的停车位姿，目标点标在地面上。'),
          T('La cámara del mástil sigue al objetivo más cercano y, durante la toma, a la muestra.', 'The mast camera tracks the nearest target and, during pickup, the sample.', 'マストカメラは最も近い対象を追い、採取中はサンプルを追います。', '桅杆相机跟踪最近的目标，采样时则跟踪样本。'),
        ] },
        { h: T('Toma de muestra', 'Sample pickup', 'サンプル採取', '样本拾取'), steps: [
          T('Planear', 'Plan', '計画', '规划'), T('Alcanzar', 'Reach', '接近', '接近'), T('Bajar', 'Descend', '降下', '下降'), T('Sujetar', 'Grip', '把持', '夹取'),
          T('Subir', 'Lift', '持ち上げ', '抬起'), T('Llevar a la caché', 'Carry to the cache', 'キャッシュへ運ぶ', '送往样本仓'), T('Soltar', 'Release', '解放', '释放'), T('Plegar', 'Stow', '格納', '收起'),
        ], core: 3 },
        { h: SIM.topics, ul: [
          T('<code>/scan</code>: LiDAR 2D contra las rocas.', '<code>/scan</code>: 2D LiDAR against the rocks.', '<code>/scan</code>：岩に当たる 2D LiDAR。', '<code>/scan</code>：照射岩石的 2D LiDAR。'),
          T('<code>/joint_states</code>: base, hombro, codo y muñeca del brazo.', '<code>/joint_states</code>: arm base, shoulder, elbow and wrist.', '<code>/joint_states</code>：アームのベース・肩・肘・手首。', '<code>/joint_states</code>：机械臂底座、肩、肘、腕。'),
          SIM.imu, SIM.odom, SIM.cam,
        ] },
        { h: H.try, wide: true, p: T('En el laboratorio puedes pausarlo, girar la cámara arrastrando y activar la visión, el LiDAR y los ejes TF. Cada vez que llega a una muestra, el brazo la toma y la guarda en la caché.', 'In the lab you can pause it, drag to orbit the camera and toggle the vision view, the LiDAR and the TF axes. Each time it reaches a sample, the arm picks it up and stores it in the cache.', 'ラボでは、一時停止、ドラッグでのカメラ回転、ビジョン・LiDAR・TF 軸の切り替えができます。サンプルに着くたびに、アームがそれを拾ってキャッシュに格納します。', '在实验室中，你可以暂停、拖动旋转相机，并切换视觉画面、LiDAR 和 TF 坐标轴。每到达一个样本，机械臂就会拾取并放入样本仓。') },
      ],
      tags: ['ROS 2', 'Gazebo', 'MoveIt', 'Nav2', 'OpenCV', 'Three.js', 'Rocker-bogie'],
      rel: ['sim-dog', 'donrover', 'kinetiq'],
    },
    {
      id: 'donrover', group: 'more', ico: 'DR', at: 'nasa', tab: 'Don Rover', title: 'Taller de Don Rover', kind: '@ns.crumbs', sum: '@ns.p',
      chips: [{ s: 'award', t: '@dr.k' }, 'NASA Space Apps 2026', 'PWA'],
      links: [{ k: 'site', href: 'https://tallerdedonrover.vercel.app', t: 'Demo' }, { k: 'gh', href: GH + 'Taller-de-Don-Rover' }],
      media: {
        imgs: [['donrover.webp', 1200, 750, 'tallerdedonrover.vercel.app', '@dr.alt'],
          ['donrover-robot.webp', 900, 745, '', T('Don Rover físico, con su pantalla redonda, junto a la consola del profe', 'The physical Don Rover, with its round screen, next to the teacher console', '丸い画面を持つ実物の Don Rover と先生用コンソール', '带圆形屏幕的实体 Don Rover 与教师控制台')]],
        cap: T('La colonia MARS-01 en 3D, y Don Rover junto a la consola del profe: la misión The Final Colony, generada con IA y datos de la NASA', 'The MARS-01 colony in 3D, and Don Rover next to the teacher console: The Final Colony mission, generated with AI and NASA data', '3D の MARS-01 コロニーと、先生用コンソール横の Don Rover。ミッション「The Final Colony」は AI と NASA のデータで生成', '3D 的 MARS-01 殖民地，以及教师控制台旁的 Don Rover：The Final Colony 任务由 AI 与 NASA 数据生成'),
      },
      spec: [
        [L.challenge, 'Junior Astronaut Mission Trainer'],
        [L.result, T('2.º lugar en la etapa local, con pase a la etapa global', '2nd place in the local round, advancing to the global round', '地方大会2位、グローバル選考へ進出', '地区赛第二名，晋级全球赛')],
        [L.role, T('Cocreador · equipo de 3', 'Co-creator · team of 3', '共同開発者 · 3人チーム', '联合创作者 · 3 人团队')],
        [L.forWho, T('Niñas y niños de 7 a 15 años; hasta 4 por tripulación', 'Kids aged 7 to 15; up to 4 per crew', '7〜15歳の子ども。1クルー最大4人', '7–15 岁儿童；每队最多 4 人')],
        [T('Datos NASA', 'NASA data', 'NASA データ', 'NASA 数据'), 'DONKI · NTRS · OSDR'],
        [L.ai, T('Claude con salidas validadas por JSON Schema', 'Claude with JSON Schema–validated outputs', 'JSON Schema で検証した出力を使う Claude', '使用经 JSON Schema 校验输出的 Claude')],
        [L.conn, 'WebRTC · Supabase Realtime'],
        [T('Robot', 'Robot', 'ロボット', '机器人'), T('ESP32 con pantalla redonda GC9A01', 'ESP32 with a round GC9A01 screen', '丸型 GC9A01 画面付き ESP32', '配 GC9A01 圆形屏幕的 ESP32')],
      ],
      metrics: [
        ['6', T('simuladores con física real de Marte', 'simulators with real Mars physics', '本物の火星物理を使うシミュレータ', '个采用真实火星物理的模拟器')],
        ['6', T('misiones, de Greenhouse Rescue a The Final Colony', 'missions, from Greenhouse Rescue to The Final Colony', 'ミッション（Greenhouse Rescue〜The Final Colony）', '个任务，从 Greenhouse Rescue 到 The Final Colony')],
        ['1,080', T('escenarios probados: todos los retos tienen solución', 'scenarios tested: every challenge can be solved', '検証したシナリオ。すべての課題に解がある', '个场景已验证：每个挑战都有解')],
        ['5', T('placas ESP32 compatibles con el mismo firmware', 'ESP32 boards supported by the same firmware', '同じファームウェアが動く ESP32 ボード', '款 ESP32 开发板共用同一固件')],
      ],
      secs: [
        { h: H.how, ul: [
          T('El navegador del profe, en el proyector, es el anfitrión y la única fuente de verdad; los celulares se conectan por WebRTC, o por Supabase Realtime si la red de la escuela lo bloquea.', 'The teacher’s browser on the projector is the host and the single source of truth; phones connect over WebRTC, or over Supabase Realtime if the school network blocks it.', 'プロジェクターに映す先生のブラウザがホストで、唯一の正しい状態を持ちます。生徒のスマホは WebRTC で接続し、学校のネットワークで遮断される場合は Supabase Realtime を使います。', '投影仪上教师的浏览器是主机，也是唯一的事实来源；手机通过 WebRTC 连接，若学校网络阻断则改用 Supabase Realtime。'),
          T('<b>La IA narra, el motor decide:</b> un motor determinista calcula recursos, puntajes y consecuencias; Claude solo elige entre opciones válidas y escribe.', '<b>The AI narrates, the engine decides:</b> a deterministic engine computes resources, scores and consequences; Claude only chooses among valid options and writes.', '<b>AI が語り、エンジンが決める：</b>資源・得点・結果は決定論的なエンジンが計算し、Claude は有効な選択肢から選んで文章を書くだけです。', '<b>AI 负责讲述，引擎负责决定：</b>确定性引擎计算资源、得分和后果；Claude 只在有效选项中选择并撰写文本。'),
          T('Sin IA o sin nube, el juego sigue con su propio motor y su contenido.', 'Without AI or the cloud, the game keeps going with its own engine and content.', 'AI やクラウドがなくても、独自のエンジンとコンテンツでゲームは続きます。', '没有 AI 或云服务时，游戏也能依靠自身的引擎和内容继续运行。'),
        ] },
        { h: H.class, steps: [
          T('El profe crea la misión y proyecta el QR', 'The teacher creates the mission and projects the QR code', '先生がミッションを作り QR コードを映す', '教师创建任务并投影二维码'),
          T('Cada alumno arma su astronauta y entra al Marte 3D', 'Each student builds an astronaut and enters 3D Mars', '生徒は自分の宇宙飛行士を作り 3D の火星へ', '每位学生创建宇航员并进入 3D 火星'),
          T('Minan regolito, hielo y hematita y fabrican su pieza', 'They mine regolith, ice and hematite and build their part', 'レゴリス・氷・ヘマタイトを採掘し、担当の部品を作る', '开采风化层、冰和赤铁矿并制造各自的部件'),
          T('Votan, salvan la colonia y se descarga el reporte', 'They vote, save the colony and download the report', '投票してコロニーを救い、レポートをダウンロード', '投票、拯救殖民地并下载报告'),
        ], core: 2 },
        { h: H.sci, ul: [
          T('<b>Tormenta de polvo:</b> energía solar que cae con la opacidad del polvo (NASA Mars Fact Sheet, 586 W/m²).', '<b>Dust storm:</b> solar power that drops with dust opacity (NASA Mars Fact Sheet, 586 W/m²).', '<b>砂嵐：</b>塵の不透明度で低下する太陽光発電（NASA Mars Fact Sheet、586 W/m²）。', '<b>沙尘暴：</b>太阳能随尘埃不透明度下降（NASA Mars Fact Sheet，586 W/m²）。'),
          T('<b>Fábrica de aire:</b> MOXIE produce 10 g de O₂ por hora con unos 300 W.', '<b>Air factory:</b> MOXIE makes 10 g of O₂ per hour with about 300 W.', '<b>空気工場：</b>MOXIE は約300 W で1時間に10 g の O₂ を生成。', '<b>制氧工厂：</b>MOXIE 以约 300 W 功率每小时产生 10 g 氧气。'),
          T('<b>Escudo de regolito:</b> 0.64 mSv por día, la dosis que midió el instrumento RAD de Curiosity.', '<b>Regolith shield:</b> 0.64 mSv per day, the dose measured by Curiosity’s RAD instrument.', '<b>レゴリスの遮蔽：</b>キュリオシティの RAD が測定した1日0.64 mSv の線量。', '<b>风化层屏蔽：</b>好奇号 RAD 仪器测得的每天 0.64 mSv 剂量。'),
          T('<b>Aterrizaje:</b> con la gravedad de Marte, 3.721 m/s².', '<b>Landing:</b> with Mars gravity, 3.721 m/s².', '<b>着陸：</b>火星の重力 3.721 m/s² で。', '<b>着陆：</b>采用火星重力 3.721 m/s²。'),
        ] },
        { h: H.robot, ul: [
          T('Narra la misión, dice las pistas y responde preguntas en voz alta; su boca se mueve mientras habla.', 'It narrates the mission, gives hints and answers questions out loud; its mouth moves while it speaks.', 'ミッションを語り、ヒントを伝え、質問に声で答えます。話すあいだ口が動きます。', '它讲述任务、给出提示并大声回答问题；说话时嘴巴会动。'),
          T('9 caras: atento, contento, sorprendido, pensando, escuchando, en alerta, triste, feliz y dormido.', '9 faces: attentive, content, surprised, thinking, listening, alert, sad, happy and asleep.', '9つの表情：注目、満足、驚き、考え中、聞き取り中、警戒、悲しい、うれしい、睡眠。', '9 种表情：专注、满意、惊讶、思考、倾听、警觉、难过、开心和睡觉。'),
          T('Se conecta por USB (Web Serial), Wi-Fi o la nube con Supabase.', 'It connects over USB (Web Serial), Wi-Fi or the cloud with Supabase.', 'USB（Web Serial）、Wi-Fi、Supabase 経由のクラウドで接続。', '可通过 USB（Web Serial）、Wi-Fi 或 Supabase 云端连接。'),
          T('Firmware con PlatformIO para 5 placas: KNOMI v1, ESP32-2424S012, DevKit V1, C3 SuperMini y S3 N16R8.', 'PlatformIO firmware for 5 boards: KNOMI v1, ESP32-2424S012, DevKit V1, C3 SuperMini and S3 N16R8.', 'PlatformIO のファームウェアで5種のボードに対応：KNOMI v1、ESP32-2424S012、DevKit V1、C3 SuperMini、S3 N16R8。', '基于 PlatformIO 的固件支持 5 款开发板：KNOMI v1、ESP32-2424S012、DevKit V1、C3 SuperMini 和 S3 N16R8。'),
        ] },
        { h: H.a11y, wide: true, p: T('Subtítulos grandes de todo lo que dice Don Rover, voz más lenta, preguntas por teclado, botón físico, controles táctiles grandes y respeto a prefers-reduced-motion.', 'Large captions for everything Don Rover says, a slower voice, typed questions, a physical button, large touch controls and support for prefers-reduced-motion.', 'Don Rover の発話すべてに大きな字幕、ゆっくりした音声、キーボードでの質問、物理ボタン、大きなタッチ操作、prefers-reduced-motion への対応。', 'Don Rover 所说的一切都配有大字幕，并支持慢速语音、键盘提问、实体按键、大尺寸触控以及 prefers-reduced-motion。') },
      ],
      tags: ['React 19', 'TypeScript', 'Three.js', 'Vite', 'Claude', 'Supabase Realtime', 'WebRTC', 'ESP32', 'PlatformIO', 'NASA DONKI · NTRS · OSDR'],
      rel: ['qubiko'],
    },
    {
      id: 'pid', group: 'more', ico: 'PID', at: 'mas-proyectos', tab: '@mi1.h', title: '@mi1.h', kind: '@mi1.k', sum: '@mi1.p',
      chips: ['@mi1.tb', 'UPBC', 'PLC'],
      links: [],
      media: { mini: 1, cap: T('Diagrama de bloques: referencia, controlador PID, proceso G(s) y realimentación', 'Block diagram: setpoint, PID controller, process G(s) and feedback', 'ブロック線図：目標値、PID 制御器、プロセス G(s)、フィードバック', '框图：设定值、PID 控制器、过程 G(s) 与反馈') },
      spec: [[L.type, '@mi1.tb'], [L.inst, 'UPBC'], [L.ctrl, 'PLC'], [T('Estrategia', 'Strategy', '制御方式', '控制策略'), 'PID']],
      secs: [
        { h: H.loop, wide: true, steps: [
          T('Referencia', 'Setpoint', '目標値', '设定值'), T('Controlador PID en el PLC', 'PID controller on the PLC', 'PLC 上の PID 制御器', 'PLC 中的 PID 控制器'),
          T('Proceso G(s)', 'Process G(s)', 'プロセス G(s)', '过程 G(s)'), T('Medición y realimentación', 'Measurement and feedback', '計測とフィードバック', '测量与反馈'),
        ], core: 1 },
      ],
      tags: ['PLC', '@tag.pid', 'IEC 61131-3'],
      rel: ['plcai'],
    },
    {
      id: 'plcai', group: 'more', ico: 'PLC', at: 'mas-proyectos', tab: 'PLC AI Studio', title: 'PLC AI Studio', kind: '@mi2.k', sum: '@mi2.p',
      chips: [{ s: 'oss', t: U.oss }, 'Next.js 16', 'Google Gemini'],
      links: [{ k: 'gh', href: GH + 'plcgenerador' }],
      media: { mini: 1, cap: T('Código en diagrama de escalera (Ladder) generado con IA', 'Ladder-diagram code generated with AI', 'AI が生成したラダー図のコード', 'AI 生成的梯形图代码') },
      spec: [
        [T('Marcas', 'Brands', 'メーカー', '品牌'), T('16: Siemens, Allen-Bradley, Mitsubishi, Omron, Schneider, Beckhoff, ABB y más', '16: Siemens, Allen-Bradley, Mitsubishi, Omron, Schneider, Beckhoff, ABB and more', '16社：Siemens、Allen-Bradley、三菱電機、オムロン、Schneider、Beckhoff、ABB など', '16 个：西门子、Allen-Bradley、三菱、欧姆龙、施耐德、倍福、ABB 等')],
        [L.lang, 'ST · Ladder · FBD · IL · SFC · GRAFCET'],
        [T('Seguridad funcional', 'Functional safety', '機能安全', '功能安全'), 'SIL 1–3 · PL a–e (IEC 61508 / ISO 13849)'],
        [L.ai, T('Google Gemini (gemini-2.0-flash) en el servidor', 'Google Gemini (gemini-2.0-flash) on the server', 'サーバー側の Google Gemini（gemini-2.0-flash）', '服务器端 Google Gemini（gemini-2.0-flash）')],
        ['Stack', 'Next.js 16 · React 19 · Tailwind CSS 4 · TypeScript'],
        [T('Despliegue', 'Deployment', 'デプロイ', '部署'), 'Vercel'],
      ],
      metrics: [
        ['16', T('marcas de PLC', 'PLC brands', 'PLC メーカー', 'PLC 品牌')],
        ['6', T('lenguajes IEC 61131-3', 'IEC 61131-3 languages', 'IEC 61131-3 言語', '种 IEC 61131-3 语言')],
        ['SIL 1–3', T('niveles de seguridad funcional', 'functional-safety levels', '機能安全レベル', '功能安全等级')],
      ],
      secs: [
        { h: H.feat, ul: [
          T('<b>Generación</b> de código completo con plantillas para motor trifásico, PID, batch y SCADA.', '<b>Generates</b> complete code, with templates for three-phase motors, PID, batch and SCADA.', '三相モーター、PID、バッチ、SCADA のテンプレートで完全なコードを<b>生成</b>。', '<b>生成</b>完整代码，提供三相电机、PID、批处理和 SCADA 模板。'),
          T('<b>Auditoría con IA:</b> sube código existente y recibe un análisis crítico.', '<b>AI audit:</b> upload existing code and get a critical review.', '<b>AI 監査：</b>既存のコードをアップロードすると批判的なレビューを返します。', '<b>AI 审查：</b>上传现有代码即可获得严谨的分析。'),
          T('<b>Refinamiento</b> del código con instrucciones en lenguaje natural.', '<b>Refines</b> the code with natural-language instructions.', '自然言語の指示でコードを<b>改良</b>。', '用自然语言指令<b>完善</b>代码。'),
          T('<b>Desde diagrama:</b> extrae entradas, salidas y dispositivos de la foto o el PDF de un esquema eléctrico.', '<b>From a diagram:</b> extracts inputs, outputs and devices from a photo or PDF of a wiring schematic.', '<b>図面から：</b>電気回路図の写真や PDF から入出力と機器を抽出。', '<b>从图纸开始：</b>从电气原理图的照片或 PDF 中提取输入、输出和设备。'),
          T('<b>Diagrama de conexión y lista de materiales</b> del tablero, exportable a CSV.', '<b>Terminal wiring diagram and bill of materials</b> for the panel, exportable to CSV.', '制御盤の<b>端子接続図と部品表</b>を CSV で出力。', '生成控制柜的<b>端子接线图和物料清单</b>，可导出为 CSV。'),
          T('<b>Exportación:</b> dossier PDF, archivo del IDE y ZIP con código, mapeo de I/O y plan de pruebas.', '<b>Export:</b> PDF dossier, IDE file and a ZIP with code, I/O map and test plan.', '<b>出力：</b>PDF 資料、IDE 用ファイル、コード・I/O マップ・試験計画を含む ZIP。', '<b>导出：</b>PDF 文档、IDE 文件，以及包含代码、I/O 映射和测试计划的 ZIP。'),
        ] },
        { h: H.sec, ul: [
          T('La clave de la IA vive solo en el servidor; sin clave, la app funciona en modo demo.', 'The AI key lives only on the server; without a key, the app runs in demo mode.', 'AI のキーはサーバーだけに保存。キーがなければデモモードで動作します。', 'AI 密钥只保存在服务器端；没有密钥时应用以演示模式运行。'),
          T('Cada petición se valida y hay límite de peticiones por IP.', 'Every request is validated and rate-limited per IP.', 'すべてのリクエストを検証し、IP ごとにレート制限。', '每个请求都会校验，并按 IP 限流。'),
          T('Cabeceras de seguridad: CSP, X-Frame-Options y HSTS.', 'Security headers: CSP, X-Frame-Options and HSTS.', 'セキュリティヘッダー：CSP、X-Frame-Options、HSTS。', '安全响应头：CSP、X-Frame-Options 和 HSTS。'),
        ] },
      ],
      tags: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Google Gemini', 'Vercel', 'IEC 61131-3'],
      rel: ['pid'],
    },
    {
      id: 'axonr', group: 'more', ico: 'AX', at: 'mas-proyectos', tab: 'Axon-R', title: 'Axon-R', kind: '@mi3.k', sum: '@mi3.p',
      chips: [{ s: 'oss', t: U.oss }, 'URC 2026', T('Torneo Mexicano de Robótica', 'Mexican Robotics Tournament', 'メキシコロボット大会', '墨西哥机器人大赛')],
      links: [{ k: 'gh', href: GH + 'axon-r' }],
      media: { mini: 1, cap: T('Unidades físicas dentro del código: velocidades en m/s y distancias en cm', 'Physical units inside the code: speeds in m/s and distances in cm', 'コードの中の物理単位：速度は m/s、距離は cm', '代码中的物理单位：速度用 m/s，距离用 cm') },
      spec: [
        [L.type, T('Lenguaje de dominio específico (DSL)', 'Domain-specific language (DSL)', 'ドメイン固有言語（DSL）', '领域特定语言（DSL）')],
        [L.forWho, 'University Rover Challenge 2026 · TMR'],
        [L.output, T('C para Arduino y AVR-GCC', 'C for Arduino and AVR-GCC', 'Arduino・AVR-GCC 向けの C', '面向 Arduino 与 AVR-GCC 的 C 代码')],
        [H.compiler, 'Python 3.10+'],
        [T('Dimensiones', 'Dimensions', '次元', '量纲'), T('Longitud, tiempo, velocidad, ángulo y frecuencia', 'Length, time, velocity, angle and frequency', '長さ、時間、速度、角度、周波数', '长度、时间、速度、角度和频率')],
        [T('Club', 'Club', 'クラブ', '俱乐部'), 'CRAI · TecNM Campus Mexicali'],
      ],
      secs: [
        { h: H.problem, ul: [
          T('Mezclar centímetros con metros o segundos con milisegundos.', 'Mixing centimeters with meters, or seconds with milliseconds.', 'センチとメートル、秒とミリ秒を取り違える。', '把厘米和米、秒和毫秒混用。'),
          T('Lazos de control que no cumplen sus tiempos.', 'Control loops that miss their deadlines.', '制御ループが周期を守れない。', '控制回路无法满足时序要求。'),
          T('Muchos motores y sensores con configuraciones distintas.', 'Many motors and sensors with different configurations.', '設定の異なる多数のモーターとセンサー。', '大量配置各异的电机和传感器。'),
          T('Errores de unidades difíciles de rastrear en el código.', 'Unit errors that are hard to trace through the code.', 'コード中で追跡しにくい単位の誤り。', '在代码中难以追踪的单位错误。'),
        ] },
        { h: H.compiler, steps: [
          T('Lexer: reconoce unidades como rpm, cm, ms y Hz', 'Lexer: recognizes units such as rpm, cm, ms and Hz', '字句解析：rpm、cm、ms、Hz などの単位を認識', '词法分析：识别 rpm、cm、ms、Hz 等单位'),
          T('Parser: construye el árbol de sintaxis', 'Parser: builds the syntax tree', '構文解析：構文木を作る', '语法分析：构建语法树'),
          T('Análisis dimensional de las unidades', 'Dimensional analysis of units', '単位の次元解析', '单位的量纲分析'),
          T('Generador de código C', 'C code generator', 'C コード生成', 'C 代码生成'),
        ], core: 2 },
        { h: H.guar, wide: true, ul: [
          T('<b>Tipos físicos:</b> el compilador detecta errores de unidades antes de cargar el código.', '<b>Physical types:</b> the compiler catches unit errors before the code is flashed.', '<b>物理型：</b>書き込み前にコンパイラが単位の誤りを検出。', '<b>物理类型：</b>编译器在烧录前就能发现单位错误。'),
          T('<b>Tiempo real:</b> plazos declarativos para que los lazos de control cumplan sus tiempos.', '<b>Real time:</b> declarative deadlines so control loops meet their timing.', '<b>リアルタイム：</b>宣言的なデッドラインで制御ループの周期を守る。', '<b>实时：</b>声明式截止时间，确保控制回路满足时序。'),
          T('<b>Hardware:</b> motores y sensores como declaraciones de primera clase.', '<b>Hardware:</b> motors and sensors as first-class declarations.', '<b>ハードウェア：</b>モーターとセンサーを第一級の宣言として扱う。', '<b>硬件：</b>电机和传感器作为一等声明。'),
          T('<b>Salida eficiente:</b> C optimizado para microcontroladores Arduino y AVR.', '<b>Efficient output:</b> optimized C for Arduino and AVR microcontrollers.', '<b>効率的な出力：</b>Arduino・AVR マイコン向けに最適化した C。', '<b>高效输出：</b>为 Arduino 和 AVR 单片机优化的 C 代码。'),
        ] },
      ],
      tags: ['Python', 'C', 'Arduino', 'AVR-GCC', 'DSL'],
      rel: ['cad-rover', 'kinetiq'],
    },
    {
      id: 'brl', group: 'more', ico: 'BRL', at: 'mas-proyectos', tab: 'BRL Control Pro', title: 'BRL Control Pro', kind: '@mi4.k', sum: '@mi4.p',
      chips: ['PWA', 'Baja Robotics League', { s: 'oss', t: U.oss }],
      links: [{ k: 'site', href: 'https://control-futbol.vercel.app', t: 'App' }, { k: 'gh', href: GH + 'control-futbol' }],
      media: { img: ['brl.webp', 1200, 750, 'control-futbol.vercel.app', '@mi4.alt'] },
      spec: [
        [L.forWho, T('Club de Robótica del Instituto Tecnológico de Mexicali · Baja Robotics League', 'Robotics Club at the Instituto Tecnológico de Mexicali · Baja Robotics League', 'メヒカリ工科大学ロボットクラブ · Baja Robotics League', '墨西卡利理工学院机器人俱乐部 · Baja Robotics League')],
        [L.conn, 'Bluetooth BLE · WiFi (WebSocket) · RF (Serial)'],
        [L.fw, T('C++ para ESP32 DevKit V1 y Arduino Uno/Nano', 'C++ for ESP32 DevKit V1 and Arduino Uno/Nano', 'ESP32 DevKit V1・Arduino Uno/Nano 向け C++', '面向 ESP32 DevKit V1 与 Arduino Uno/Nano 的 C++')],
        [L.hw, 'L298N · Servo SG90 · HC-12 RF'],
        [T('Protocolo', 'Protocol', 'プロトコル', '协议'), T('Binario propio de 8 bytes, JSON y CSV', 'Custom 8-byte binary, JSON and CSV', '独自の8バイトバイナリ、JSON、CSV', '自定义 8 字节二进制、JSON 与 CSV')],
      ],
      metrics: [
        ['3', T('métodos de conexión', 'connection methods', '接続方式', '种连接方式')],
        ['8 B', T('por comando en el protocolo binario', 'per command in the binary protocol', 'バイナリプロトコルの1コマンドあたり', '二进制协议中每条指令')],
        ['2', T('joysticks: avance y giro', 'joysticks: drive and turn', 'ジョイスティック：移動と旋回', '个摇杆：前进与转向')],
      ],
      secs: [
        { h: H.feat, ul: [
          T('PWA instalable en celular, tablet o PC.', 'A PWA you can install on a phone, tablet or PC.', 'スマホ・タブレット・PC にインストールできる PWA。', '可安装在手机、平板或电脑上的 PWA。'),
          T('Joysticks duales para avanzar y girar.', 'Dual joysticks to drive and turn.', '移動と旋回のデュアルジョイスティック。', '双摇杆分别控制前进与转向。'),
          T('Acciones de juego: patada, pase y jugada especial.', 'Game actions: kick, pass and special play.', '試合用アクション：キック、パス、スペシャルプレー。', '比赛动作：射门、传球和特殊战术。'),
          T('Telemetría en tiempo real: ping, batería y estado de conexión.', 'Real-time telemetry: ping, battery and connection status.', 'リアルタイムのテレメトリ：ping、バッテリー、接続状態。', '实时遥测：延迟、电量和连接状态。'),
          T('Paro de emergencia instantáneo.', 'Instant emergency stop.', '即時の非常停止。', '一键紧急停止。'),
        ] },
        { h: H.conn, steps: [
          T('App PWA en el celular', 'PWA on the phone', 'スマホの PWA', '手机上的 PWA'),
          'BLE · WebSocket · Web Serial',
          T('ESP32 o Arduino', 'ESP32 or Arduino', 'ESP32 または Arduino', 'ESP32 或 Arduino'),
          T('Motores y pateador', 'Motors and kicker', 'モーターとキッカー', '电机与踢球器'),
        ], core: 1 },
      ],
      tags: ['JavaScript', 'PWA', 'Web Bluetooth', 'WebSocket', 'Web Serial', 'C++', 'ESP32', 'Arduino'],
      rel: ['cad-soccer', 'crai'],
    },
    {
      id: 'djmix', group: 'more', ico: 'DJ', at: 'mas-proyectos', tab: 'DJ Auto-Mix', title: 'DJ Auto-Mix', kind: '@mi6.k', sum: '@mi6.p',
      chips: [{ s: 'oss', t: U.oss }, 'OpenCV', 'MediaPipe'],
      links: [{ k: 'gh', href: GH + 'dj-mixed' }],
      media: { mini: 1, cap: T('Dos decks que se mezclan con la posición de las manos', 'Two decks mixed by hand position', '手の位置でミックスする2つのデッキ', '用手的位置混合两个唱盘') },
      spec: [
        [L.input, T('Cámara web', 'Webcam', 'Web カメラ', '网络摄像头')],
        [T('Detección', 'Detection', '検出', '检测'), T('MediaPipe: manos', 'MediaPipe: hands', 'MediaPipe：手', 'MediaPipe：手部')],
        [T('Video', 'Video', '映像', '视频'), 'OpenCV'],
        [T('Audio', 'Audio', 'オーディオ', '音频'), 'Pygame · NumPy'],
        [T('Efectos', 'Effects', 'エフェクト', '效果'), 'echo · flanger · lowpass · highpass · reverb · bitcrush'],
        [T('Requisitos', 'Requirements', '要件', '环境要求'), 'Python 3.8+'],
      ],
      metrics: [
        ['6', T('efectos en cadena', 'chained effects', 'チェーンエフェクト', '种串联效果')],
        ['3', T('bandas de EQ por deck', 'EQ bands per deck', 'デッキごとの EQ バンド', '每个唱盘的 EQ 频段')],
        ['4', T('hot cues por deck', 'hot cues per deck', 'デッキごとのホットキュー', '每个唱盘的热点')],
        ['1–8', T('beats por loop', 'beats per loop', 'ループの拍数', '每个循环的节拍')],
      ],
      secs: [
        { h: H.gestures, ul: [
          T('<b>Altura de la mano:</b> volumen del deck.', '<b>Hand height:</b> deck volume.', '<b>手の高さ：</b>デッキの音量。', '<b>手的高度：</b>唱盘音量。'),
          T('<b>Distancia entre manos:</b> crossfader.', '<b>Distance between hands:</b> crossfader.', '<b>両手の距離：</b>クロスフェーダー。', '<b>双手距离：</b>交叉推子。'),
          T('<b>Puño cerrado:</b> reproducir o pausar.', '<b>Closed fist:</b> play or pause.', '<b>握りこぶし：</b>再生・一時停止。', '<b>握拳：</b>播放或暂停。'),
          T('<b>Pinza:</b> cambiar de efecto.', '<b>Pinch:</b> switch effects.', '<b>ピンチ：</b>エフェクト切り替え。', '<b>捏合：</b>切换效果。'),
          T('<b>Sin manos:</b> auto-mix al centro.', '<b>No hands:</b> auto-mix to the center.', '<b>手がないとき：</b>中央へ自動ミックス。', '<b>无手势：</b>自动混音回到中间。'),
        ] },
        { h: H.feat, ul: [
          T('EQ de 3 bandas por deck con el gesto de tres dedos.', '3-band EQ per deck with a three-finger gesture.', '3本指ジェスチャーでデッキごとの3バンド EQ。', '三指手势调节每个唱盘的 3 段 EQ。'),
          T('Loops de 1, 2, 4 u 8 beats con el pulgar arriba.', 'Loops of 1, 2, 4 or 8 beats with a thumbs-up.', 'サムズアップで1・2・4・8拍のループ。', '竖起大拇指设置 1、2、4 或 8 拍循环。'),
          T('4 hot cues por deck para saltar al instante.', '4 hot cues per deck for instant jumps.', 'デッキごとに4つのホットキューで即座にジャンプ。', '每个唱盘 4 个热点，可瞬间跳转。'),
          T('Filtro con la mano abierta y pitch con el gesto de paz.', 'Filter with an open hand and pitch with the peace sign.', '開いた手でフィルター、ピースサインでピッチ。', '张开手掌控制滤波，比“耶”调整音高。'),
        ] },
      ],
      tags: ['Python', 'OpenCV', 'MediaPipe', 'Pygame', 'NumPy'],
    },
  ];

  // Diseños CAD: la ficha toma escala, piezas y envolvente del propio modelo 3D
  const CAD_REL = { cell: [], arm: [], rover: ['kinetiq', 'axonr'], rocket: [], soccer: ['brl'], herds: ['herds', 'qwos'] };
  ['cell', 'arm', 'rover', 'rocket', 'soccer', 'herds'].forEach((m, i) => {
    const n = i + 1;
    LIST.push({
      id: 'cad-' + m, group: 'cad', ico: 'D' + pad(n), at: 'cad-' + m, cad: m, n,
      tab: '@d' + n + '.h', title: '@d' + n + '.h', kind: '@d' + n + '.crumbs', sum: '@d' + n + '.p',
      chips: [{ s: 'plain', t: 'D-' + pad(n) }, m === 'cell' ? T('Proyecto ITM', 'ITM project', 'ITM プロジェクト', 'ITM 项目') : m === 'herds' ? T('Modelo conceptual', 'Conceptual model', '概念モデル', '概念模型') : U.study, 'Three.js'],
      links: [{ k: 'cad', cad: m }],
      media: { cad: m },
      tags: m === 'cell' ? ['SolidWorks', 'AutoCAD', 'Three.js'] : ['Three.js', 'CAD', T('Vista explosionada', 'Exploded view', '分解図', '爆炸视图')],
      rel: CAD_REL[m],
    });
  });

  LIST.push({
    id: 'herds', group: 'patent', ico: 'HD', at: 'patente', tab: 'HER-DS1', title: '@pt.h', kind: '@pt.crumbs',
    sum: T('Tecnología de desalinización con un hidrogel electro-responsivo que adsorbe iones de forma selectiva: desaliniza sin generar salmuera tóxica. La solicitud de patente mexicana se presentó el 7 de agosto de 2025 y está en trámite.', 'Desalination technology based on an electro-responsive hydrogel that selectively adsorbs ions: it desalinates without producing toxic brine. The Mexican patent application was filed on August 7, 2025 and is pending.', 'イオンを選択的に吸着する電気応答性ハイドロゲルを使った淡水化技術で、有害な塩水を出さずに淡水化します。メキシコでの特許出願は2025年8月7日に提出され、現在審査中です。', '一种基于可选择性吸附离子的电响应水凝胶的海水淡化技术：淡化过程中不产生有毒盐水。墨西哥专利申请已于 2025 年 8 月 7 日提交，目前正在审查中。'),
    chips: [{ s: 'award', t: T('Patente en trámite', 'Patent pending', '特許出願中', '专利申请中') }, 'MX/A/2025/012269', T('Inventor principal', 'Lead inventor', '筆頭発明者', '第一发明人')],
    links: [{ k: 'site', href: 'https://herds-1.vercel.app', t: 'herds-1.vercel.app' }, { k: 'cad', cad: 'herds' }],
    media: { img: ['herds.webp', 1200, 467, 'herds-1.vercel.app', '@pt.alt'], cap: '@pt.cap' },
    spec: [
      [L.app, 'MX/A/2025/012269'], [L.filed, '@pt.tb2'],
      [L.status, T('En trámite', 'Pending', '審査中', '审查中')],
      [L.role, T('Inventor principal', 'Lead inventor', '筆頭発明者', '第一发明人')],
      [L.project, 'AGUA VIVA'],
      [T('Aval', 'Endorsement', '評価', '认可'), '@pt.2s'],
      [T('Postulaciones', 'Applications', '応募', '申报'), '@pt.3s'],
    ],
    metrics: [
      ['0', T('descarga líquida: sin salmuera tóxica', 'liquid discharge: no toxic brine', '液体排出ゼロ：有害な塩水を出さない', '液体排放：不产生有毒盐水')],
      ['UNAM', T('dictamen técnico de factibilidad', 'technical feasibility opinion', '技術的な実現可能性の評価', '技术可行性意见')],
      ['2', T('postulaciones: Premio IMPI 2025 y Cleantech Challenge México 2025', 'applications: IMPI Award 2025 and Cleantech Challenge México 2025', '応募：IMPI 賞2025、Cleantech Challenge México 2025', '项申报：2025 IMPI 奖与 2025 墨西哥清洁技术挑战赛')],
    ],
    secs: [
      { h: H.adv, ul: [
        T('<b>Cero descarga líquida:</b> desaliniza sin generar salmuera tóxica.', '<b>Zero liquid discharge:</b> desalinates without producing toxic brine.', '<b>液体排出ゼロ：</b>有害な塩水を出さずに淡水化。', '<b>零液体排放：</b>淡化过程中不产生有毒盐水。'),
        T('<b>Adsorción selectiva:</b> un hidrogel que responde a la electricidad retiene los iones.', '<b>Selective adsorption:</b> a hydrogel that responds to electricity captures the ions.', '<b>選択的吸着：</b>電気に応答するハイドロゲルがイオンを捕捉。', '<b>选择性吸附：</b>对电刺激有响应的水凝胶捕获离子。'),
        T('<b>Aval científico:</b> dictamen técnico de factibilidad de la UNAM.', '<b>Scientific backing:</b> a technical feasibility opinion from UNAM.', '<b>科学的裏付け：</b>UNAM による技術的実現可能性の評価。', '<b>科学背书：</b>墨西哥国立自治大学出具的技术可行性意见。'),
      ] },
      { h: H.eco, ul: [
        T('<b>QWOS:</b> optimiza la operación en tiempo real con computación cuántica.', '<b>QWOS:</b> optimizes operation in real time with quantum computing.', '<b>QWOS：</b>量子コンピューティングで運転をリアルタイムに最適化。', '<b>QWOS：</b>利用量子计算实时优化运行。'),
        T('<b>HERDS-1:</b> rovers agrotech que siembran el hidrogel patentado.', '<b>HERDS-1:</b> agrotech rovers that sow the patented hydrogel.', '<b>HERDS-1：</b>特許ハイドロゲルをまくアグリテック・ローバー。', '<b>HERDS-1：</b>播撒专利水凝胶的农业科技漫游车。'),
        T('<b>Módulo de celdas:</b> modelo CAD conceptual con vista explosionada.', '<b>Cell module:</b> a conceptual CAD model with an exploded view.', '<b>セルモジュール：</b>分解図付きの概念 CAD モデル。', '<b>单元模块：</b>带爆炸视图的概念 CAD 模型。'),
      ] },
    ],
    tags: [T('Hidrogel electro-responsivo', 'Electro-responsive hydrogel', '電気応答性ハイドロゲル', '电响应水凝胶'), T('Adsorción selectiva', 'Selective adsorption', '選択的吸着', '选择性吸附'), 'ZLD', 'QWOS', 'HERDS-1'],
    rel: ['qwos', 'cad-herds'],
  });

  const GROUPS = [
    { id: 'startups', label: '@page.startups' },
    { id: 'ing', label: '@ing.h' },
    { id: 'sim', label: T('Simulación y Physical AI', 'Simulation and Physical AI', 'シミュレーションとフィジカルAI', '仿真与物理 AI') },
    { id: 'more', label: '@ing.more' },
    { id: 'cad', label: '@page.diseno' },
    { id: 'cadlib', label: T('Biblioteca CAD', 'CAD library', 'CADライブラリ', 'CAD 模型库') },
    { id: 'patent', label: T('Patente', 'Patent', '特許', '专利') },
  ];
  // Otros scripts pueden sumar proyectos (por ejemplo, las simulaciones) antes de que se abra el visor
  const byId = {};
  const index = () => { LIST.forEach(p => { byId[p.id] = p; }); };
  index();
  const get = id => byId[id];
  const ALL = 'todos';
  const has = id => id === ALL || !!get(id);
  const order = () => GROUPS.flatMap(g => LIST.filter(p => p.group === g.id));

  // ---------- estado del visor ----------
  const tabsEl = document.getElementById('pvTabs'), body = document.getElementById('pvBody');
  const pathEl = document.getElementById('pvPath'), noteEl = document.getElementById('pvNote');
  const dock = document.getElementById('pvDock'), dockT = document.getElementById('pvDockT'), dockN = document.getElementById('pvDockN');
  const MAX = 8;
  let tabs = [], active = null, state = 'closed', seq = 0, fresh = null, query = '', noteTimer = 0;
  const used = {}, scrolls = {}, els = new Map();

  function note(k) {
    noteEl.textContent = u(k);
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { noteEl.textContent = ''; }, 2600);
  }
  function add(id, at) {
    if (tabs.includes(id)) return;
    if (tabs.length >= MAX) {
      const old = tabs.filter(t => t !== active).sort((a, b) => used[a] - used[b])[0];
      if (old) { tabs.splice(tabs.indexOf(old), 1); delete scrolls[old]; note('limit'); }
    }
    if (at != null && at > -1) tabs.splice(at, 0, id); else tabs.push(id);
    fresh = id;
  }
  function setActive(id, writeHash) {
    if (active && active !== id) {
      scrolls[active] = body.scrollTop;
      body.dataset.dir = tabs.indexOf(id) < tabs.indexOf(active) ? 'back' : 'fwd';
    } else body.dataset.dir = 'up';
    active = id; used[id] = ++seq;
    syncTabs(); render();
    if (writeHash && window.site) window.site.setHash('#p-' + id);
  }
  // Abre (o enfoca) la pestaña de un proyecto
  function open(id, opts = {}) {
    if (!has(id)) return;
    if (!tabs.includes(id)) {
      const at = opts.replace ? tabs.indexOf(opts.replace) : -1;
      if (at > -1) { tabs.splice(at, 1); add(id, at); } else add(id);
    }
    setActive(id, !opts.route);
    if (state !== 'open') {
      state = 'open';
      dock.hidden = true;
      const showing = dlg.open;
      abortExit();
      if (!dlg.open) dlg.showModal();
      if (!showing) enter();
      focusActive();
    }
  }
  // Guarda de dónde sale la ventana: la tarjeta que contiene al botón (si cabe en pantalla) o el botón mismo
  function grab(el) {
    if (reduce || !el) return;
    const card = el.closest('.cl-card, .mini, .hb, .area') || el;
    const r = card.getBoundingClientRect();
    from = { r: r.height && r.height < innerHeight * 0.9 ? r : el.getBoundingClientRect(), t: performance.now() };
  }
  // Una capa del color de la ventana crece desde el origen hasta el marco de la ventana; encima aparece la ventana
  function enter() {
    const src = from && performance.now() - from.t < 1500 ? from.r : null;
    from = null;
    if (reduce || !win.animate) return;
    if (!src) {
      win.animate([
        { opacity: 0, transform: 'translateX(-50%) translateY(26px) scale(.965)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'translateX(-50%)', filter: 'blur(0px)' },
      ], { duration: 700, easing: SPRING, fill: 'backwards' });
      return;
    }
    const W = win.getBoundingClientRect();
    const rad = parseFloat(getComputedStyle(win).borderTopLeftRadius) || 0;
    const ins = (r, k) => `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(innerHeight - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round ${k}px)`;
    const g = document.createElement('div');
    g.className = 'pv-ghost';
    dlg.insertBefore(g, win);
    g.animate([{ clipPath: ins(src, 16), opacity: 0.6 }, { clipPath: ins(W, rad), opacity: 1 }], { duration: 680, easing: SPRING, fill: 'forwards' });
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 640, fill: 'forwards', composite: 'replace' })
      .finished.then(() => g.remove(), () => g.remove());
    win.animate([
      { opacity: 0, transform: 'translateX(-50%) translateY(16px) scale(.985)', filter: 'blur(8px)' },
      { opacity: 1, transform: 'translateX(-50%)', filter: 'blur(0px)' },
    ], { duration: 520, delay: 250, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
  }
  // Salida animada; el diálogo se cierra (y se limpia) cuando termina. Si se vuelve a abrir antes, se cancela.
  function shut(kind, after) {
    // si ya se está yendo (p. ej. minimizando) y llega otra orden, al terminar corre la más reciente
    if (exiting) { exitAfter = after; return; }
    if (!dlg.open) { if (after) after(); return; }
    if (reduce || !win.animate) { dlg.close(); if (after) after(); return; }
    const W = win.getBoundingClientRect();
    let kf, opt;
    if (kind === 'min') {
      const tx = innerWidth - 120 - (W.left + W.width / 2), ty = innerHeight - 40 - (W.top + W.height / 2);
      kf = [{ transform: 'translateX(-50%)', opacity: 1, borderRadius: getComputedStyle(win).borderTopLeftRadius },
        { transform: `translateX(-50%) translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(.06)`, opacity: 0, borderRadius: '200px' }];
      opt = { duration: 480, easing: 'cubic-bezier(.65,0,.8,.3)', fill: 'forwards' };
    } else {
      kf = [{ transform: 'translateX(-50%)', opacity: 1, filter: 'blur(0px)' },
        { transform: 'translateX(-50%) translateY(22px) scale(.96)', opacity: 0, filter: 'blur(8px)' }];
      opt = { duration: 300, easing: 'cubic-bezier(.4,0,.9,.4)', fill: 'forwards' };
    }
    dlg.classList.add('is-closing');
    const a = win.animate(kf, opt);
    exiting = a; exitAfter = after;
    a.finished.then(() => {
      if (exiting !== a) return;
      const done = exitAfter;
      exiting = null; exitAfter = null;
      dlg.classList.remove('is-closing');
      dlg.close();
      a.cancel();
      if (done) done();
    }, () => {});
  }
  function abortExit() {
    if (!exiting) return;
    const a = exiting;
    exiting = null; exitAfter = null;
    dlg.classList.remove('is-closing');
    a.cancel();
  }
  function closeTab(id) {
    const i = tabs.indexOf(id);
    if (i < 0) return;
    tabs.splice(i, 1); delete scrolls[id];
    if (!tabs.length) { closeAll(); return; }
    if (id === active) { active = null; setActive(tabs[Math.min(i, tabs.length - 1)], true); } else syncTabs();
  }
  function restoreHash() {
    if (!window.site) return;
    if (history.state && history.state.pv) history.back();
    else window.site.setHash('#' + window.site.current());
  }
  function closeAll(fromRoute) {
    const was = state;
    state = 'closed'; tabs = []; active = null;
    for (const k in scrolls) delete scrolls[k];
    dock.hidden = true;
    // la ficha sigue visible mientras la ventana se va; después se vacía
    shut('close', () => { if (state === 'closed') { syncTabs(); body.innerHTML = ''; } });
    if (!fromRoute && was === 'open') restoreHash();
  }
  function minimize() {
    if (state !== 'open') return;
    scrolls[active] = body.scrollTop;
    state = 'min';
    updateDock();
    shut('min', () => { if (state === 'min') dock.hidden = false; });
    restoreHash();
  }
  // El router llama a hide() cuando la URL vuelve a una sección: el visor se cierra sin tocar el historial
  function hide() { if (state === 'open') closeAll(true); }
  function launch(id) {
    if (id === '*') id = ALL;
    if (!has(id)) return;
    if (state === 'open' || !window.site) { open(id); return; }
    window.site.go('#p-' + id, { pv: 1 });
  }
  function updateDock() {
    dockT.textContent = u('open');
    dockN.textContent = tabs.length;
    dock.setAttribute('aria-label', u('reopen', { n: tabs.length }));
  }
  function focusActive() {
    const el = els.get(active);
    if (el) el.firstElementChild.focus({ preventScroll: true });
  }

  // ---------- barra de pestañas ----------
  function makeTab(id) {
    const w = document.createElement('div');
    w.className = 'pv-tab'; w.setAttribute('role', 'presentation'); w.dataset.id = id;
    w.innerHTML = `<button type="button" role="tab" id="pvt-${id}" aria-controls="pvBody"><span class="pv-ico"></span><span class="pv-tt"></span></button><button type="button" class="pv-x" tabindex="-1"><svg aria-hidden="true"><use href="#i-close"/></svg></button>`;
    els.set(id, w);
    return w;
  }
  function syncTabs() {
    els.forEach((el, id) => { if (!tabs.includes(id)) { el.remove(); els.delete(id); } });
    tabs.forEach((id, i) => {
      const el = els.get(id) || makeTab(id);
      if (tabsEl.children[i] !== el) tabsEl.insertBefore(el, tabsEl.children[i] || null);
      const p = get(id), on = id === active, name = id === ALL ? plain(U.newTab) : plain(p.tab);
      el.classList.toggle('is-on', on);
      if (id === fresh && !reduce) { el.classList.add('is-new'); el.addEventListener('animationend', () => el.classList.remove('is-new'), { once: true }); }
      const b = el.firstElementChild, ico = b.firstElementChild;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      b.title = name;
      ico.classList.toggle('is-all', id === ALL);
      ico.innerHTML = id === ALL ? '<svg aria-hidden="true"><use href="#i-plus"/></svg>' : esc(p.ico);
      b.lastElementChild.textContent = name;
      el.lastElementChild.setAttribute('aria-label', u('closeX', { x: name }));
      if (on && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    fresh = null;
    if (state === 'min') updateDock();
  }

  // ---------- contenido de cada pestaña ----------
  const chipHTML = c => {
    if (c && !Array.isArray(c) && typeof c === 'object') {
      const cls = c.s === 'live' ? ' class="is-status"' : c.s === 'award' ? ' class="is-status is-award"' : '';
      return `<li${cls}>${cls ? '<i></i>' : ''}${say(c.t)}</li>`;
    }
    return `<li>${say(c)}</li>`;
  };
  function linkHTML(l, i) {
    const cls = 'btn sm' + (i ? ' ghost' : '');
    if (l.k === 'cad') return `<button class="${cls}" type="button" data-cad="${l.cad}"><svg aria-hidden="true"><use href="#i-cube"/></svg>${I.t('ui.opencad')}</button>`;
    if (l.k === 'live') return `<a class="${cls}" href="${l.href}"${l.sim ? ` data-sim="${l.sim}"` : ''}>${say(l.t)}<svg aria-hidden="true"><use href="#i-right"/></svg></a>`;
    const gh = l.k === 'gh';
    return `<a class="${cls}" href="${l.href}" target="_blank" rel="noopener">${gh ? '<svg aria-hidden="true"><use href="#i-gh"/></svg>' : ''}${l.t ? say(l.t) : 'GitHub'}${gh ? '' : '<svg aria-hidden="true"><use href="#i-arrow"/></svg>'}</a>`;
  }
  const shot = ([src, w, h, bar, alt]) => `<div class="pj-shot">${bar ? `<div class="shot-bar"><i></i><i></i><i></i><span>${esc(bar)}</span></div>` : ''}<img src="assets/img/${src}" width="${w}" height="${h}" alt="${esc(plain(alt))}" decoding="async"${bar ? '' : ' class="solo"'}></div>`;
  const PENDULUM = `<svg viewBox="0 0 320 214" aria-hidden="true"><path class="ln" d="M14 188H306"/><path class="dsh" d="M160 150V24"/><g><path class="ln" d="M160 150 204 56" style="stroke-width:3"/><circle class="fl" cx="204" cy="56" r="11"/><animateTransform attributeName="transform" type="rotate" values="0 160 150;-6 160 150;4 160 150;-2 160 150;0 160 150" dur="5s" repeatCount="indefinite"/></g><rect class="fl" x="118" y="146" width="84" height="26" rx="4"/><circle class="fl" cx="138" cy="178" r="9"/><circle class="fl" cx="182" cy="178" r="9"/><circle class="ln" cx="160" cy="150" r="3"/><path class="ln" d="M160 108A42 42 0 0 1 177.7 111.9"/><text class="tx" x="163" y="100">θ</text><path class="ln" d="M60 159H112M104 153l8 6-8 6"/><text class="tx" x="78" y="151">F</text><path class="ln" d="M118 204H212M204 199l8 5-8 5"/><text class="tx" x="220" y="207">x, ẋ</text><text class="tx" x="220" y="50">m = 0.3 kg</text><text class="tx" x="214" y="166">M = 1.0 kg</text><text class="tx" x="192" y="114">L = 0.6 m</text></svg>`;

  function cadData(p) {
    const d = window.cadSpec ? window.cadSpec(p.cad) : null;
    if (!d) return null;
    const total = d.parts.reduce((s, x) => s + x.q, 0);
    const n = v => Math.round(v).toLocaleString(I.locale || 'es-MX');
    return { d, total, size: d.size ? `${n(d.size.x)} × ${n(d.size.z)} × ${n(d.size.y)} mm` : '' };
  }
  function media(p) {
    const m = p.media || {};
    let inner = '', cap = m.cap;
    if (m.img) inner = shot(m.img);
    else if (m.imgs) inner = `<div class="pj-gal">${m.imgs.map(shot).join('')}</div>`;
    else if (m.lam) inner = '<div data-clone="lam"></div>';
    else if (m.mini) inner = '<div class="pj-big" data-clone="mini"></div>';
    else if (m.svg === 'pendulum') inner = `<div class="pj-big">${PENDULUM}</div>`;
    else if (m.cad) {
      const c = cadData(p), n = p.n;
      inner = `<div class="pj-cadbox"><ol class="bp-rows">${[1, 2, 3].map(k => `<li><span>0${k}</span><em>${I.t('d' + n + '.r' + k)}</em></li>`).join('')}</ol>` +
        (c ? `<div class="bp-fill">${I.tr('{n} piezas · {k} números de parte', { n: `<b>${c.total}</b>`, k: `<b>${c.d.parts.length}</b>` })}<br>${I.tr('Escala {s} · envolvente {e}', { s: `<b>${c.d.scale}</b>`, e: `<b>${c.size}</b>` })}</div>` : '') +
        `<button class="bp-open" type="button" data-cad="${m.cad}"><svg aria-hidden="true"><use href="#i-cube"/></svg><span>${I.t('ui.opencad')}</span></button></div>`;
      cap = '@d' + n + '.fig';
    }
    if (!inner) return '';
    return `<figure class="pj-media">${inner}${cap ? `<figcaption>${say(cap)}</figcaption>` : ''}</figure>`;
  }
  function specRows(p) {
    if (!p.cad) return p.spec || [];
    const c = cadData(p), rows = [[L.sheet, 'D-' + pad(p.n)]];
    if (c) {
      rows.push([L.scale, c.d.scale]);
      if (c.size) rows.push([L.env, c.size]);
      rows.push([L.parts, I.tr('{a} en {b} números de parte', { a: c.total, b: c.d.parts.length })]);
    }
    if (p.cad === 'cell') rows.push([L.sw, 'SolidWorks · AutoCAD']);
    rows.push([L.viewer, T('Three.js en tiempo real, con vista explosionada', 'Real-time Three.js with an exploded view', '分解図付きのリアルタイム Three.js', '带爆炸视图的实时 Three.js')]);
    if (c) rows.push([L.note, I.tr(c.d.note)]);
    return rows;
  }
  function metricsOf(p) {
    if (!p.cad) return p.metrics || [];
    const c = cadData(p);
    return c ? [[String(c.total), I.tr('Piezas')], [String(c.d.parts.length), T('números de parte', 'part numbers', '品番', '零件号')], [c.d.scale, L.scale]] : [];
  }
  function secsOf(p) {
    if (!p.cad) return p.secs || [];
    const s = [{ h: H.asm, steps: [1, 2, 3].map(k => '@d' + p.n + '.r' + k), core: 1 }];
    if (window.cadSpec && window.cadSpec(p.cad)) s.push({ h: H.bom, wide: true, bom: p.cad });
    return s;
  }
  function bomHTML(m) {
    const d = window.cadSpec && window.cadSpec(m);
    if (!d) return '';
    const rows = d.parts.map((x, i) => `<tr><td>${pad(i + 1)}</td><td>${esc(I.tr(x.n))}</td><td>${esc(I.tr(x.m))}</td><td>${esc(I.tr(x.p))}</td><td>${x.q}</td></tr>`).join('');
    return `<div class="pj-bom"><table class="bom"><thead><tr><th>${I.t('cad.no')}</th><th>${I.t('cad.part')}</th><th>${I.t('cad.mat')}</th><th>${esc(I.tr('Proceso'))}</th><th>${I.t('cad.qty')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function secHTML(s, i) {
    let b = '';
    if (s.p) b = `<p>${say(s.p)}</p>`;
    if (s.ul) b += `<ul>${s.ul.map(x => `<li>${say(x)}</li>`).join('')}</ul>`;
    if (s.steps) b += `<ol class="pj-steps">${s.steps.map((x, j) => `<li${j === s.core ? ' class="core"' : ''}>${say(x)}</li>`).join('')}</ol>`;
    if (s.bom) b += bomHTML(s.bom);
    return `<section class="pj-sec${s.wide ? ' is-wide' : ''}"><h3><i>${pad(i + 1)}</i>${say(s.h)}</h3>${b}</section>`;
  }
  const tileHTML = (p, attr) => `<button class="pl-tile${tabs.includes(p.id) && attr === 'data-open' ? ' is-open' : ''}" type="button" ${attr}="${p.id}"><span class="pv-ico">${esc(p.ico)}</span><b>${esc(plain(p.tab))}</b><span>${esc(plain(p.kind))}</span></button>`;

  function pageHTML(p) {
    const list = order(), next = list[(list.indexOf(p) + 1) % list.length];
    const spec = specRows(p), mets = metricsOf(p), secs = secsOf(p);
    const rel = (p.rel || []).map(get).filter(Boolean);
    return `<article class="pj" aria-labelledby="pj-h">
      <header class="pj-head">
        <p class="crumbs">${say(p.kind)}</p>
        <h2 class="pj-title" id="pj-h">${say(p.title)}</h2>
        <p class="pj-sum">${say(p.sum)}</p>
        <ul class="pj-chips">${(p.chips || []).map(chipHTML).join('')}</ul>
        ${p.links && p.links.length ? `<div class="pj-links">${p.links.map(linkHTML).join('')}</div>` : ''}
      </header>
      <div class="pj-hero">${media(p)}${spec.length ? `<aside class="pj-spec" aria-label="${esc(plain(U.spec))}"><p class="pj-k">${say(U.spec)}</p><dl>${spec.map(([k, v]) => `<div><dt>${say(k)}</dt><dd>${say(v)}</dd></div>`).join('')}</dl></aside>` : ''}</div>
      ${mets.length ? `<div class="pj-metrics">${mets.map(([v, l]) => `<div class="pj-m"><b>${say(v)}</b><span>${say(l)}</span></div>`).join('')}</div>` : ''}
      ${secs.length ? `<div class="pj-secs">${secs.map(secHTML).join('')}</div>` : ''}
      ${p.tags && p.tags.length ? `<div class="pj-stack"><p class="label">${say(U.stack)}</p><ul class="tags">${p.tags.map(t => `<li>${say(t)}</li>`).join('')}</ul></div>` : ''}
      ${rel.length ? `<div class="pj-rel"><p class="label">${say(H.rel)}</p><div class="pl-grid">${rel.map(r => tileHTML(r, 'data-project')).join('')}</div></div>` : ''}
      <footer class="pj-foot"><a href="#${p.at}"${p.sim ? ` data-sim="${p.sim}"` : ''}><svg aria-hidden="true"><use href="#i-left"/></svg>${say(U.inSite)}</a><button type="button" data-go="${next.id}">${say(U.next)} · ${esc(plain(next.tab))}<svg aria-hidden="true"><use href="#i-right"/></svg></button></footer>
    </article>`;
  }
  function launcherHTML() {
    const groups = GROUPS.map(g => {
      const items = LIST.filter(p => p.group === g.id);
      return items.length ? `<div class="pl-group"><h3>${say(g.label)}</h3><div class="pl-grid">${items.map(p => tileHTML(p, 'data-open')).join('')}</div></div>` : '';
    }).join('');
    return `<section class="pl" aria-labelledby="pl-h">
      <div class="pl-head">
        <p class="crumbs">${say(U.viewer)} <span>&gt;</span> <b>${say(U.newTab)}</b></p>
        <h2 id="pl-h">${say(U.all)}</h2>
        <p>${u('allP', { n: LIST.length })}</p>
        <label class="pl-find"><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" autocomplete="off" spellcheck="false" placeholder="${esc(plain(U.find))}" aria-label="${esc(plain(U.find))}"></label>
      </div>
      ${groups}
      <p class="pl-empty" hidden>${say(U.none)}</p>
    </section>`;
  }
  // Texto donde busca el lanzador: nombre, categoría y tecnologías en todos los idiomas disponibles
  const haystack = p => fold([p.tab, p.title, p.kind, ...(p.tags || [])].map(v => (Array.isArray(v) ? v.join(' ') : plain(v))).join(' ') + ' ' + p.id);
  function filter() {
    const q = fold(query.trim());
    let any = false;
    body.querySelectorAll('.pl-group').forEach(g => {
      let n = 0;
      g.querySelectorAll('.pl-tile').forEach(t => { const ok = !q || haystack(get(t.dataset.open)).includes(q); t.hidden = !ok; if (ok) n++; });
      g.hidden = !n; if (n) any = true;
    });
    const empty = body.querySelector('.pl-empty');
    if (empty) empty.hidden = any;
  }
  // Las figuras de las láminas y tarjetas se copian tal cual; los id se renombran para no repetirse
  function hydrate(p) {
    const btn = document.querySelector(`main [data-project="${p.id}"]`);
    body.querySelectorAll('[data-clone]').forEach(slot => {
      let src = null;
      if (slot.dataset.clone === 'lam') src = btn && btn.closest('.lam') && btn.closest('.lam').querySelector('.lam-fig');
      if (slot.dataset.clone === 'mini') src = btn && btn.closest('.mini') && btn.closest('.mini').querySelector('.mini-fig svg');
      if (!src) { slot.remove(); return; }
      const c = src.cloneNode(true), map = {};
      c.querySelectorAll('[id]').forEach(el => { map[el.id] = el.id + '-pv'; el.id += '-pv'; });
      c.querySelectorAll('mpath, use').forEach(el => ['href', 'xlink:href'].forEach(a => {
        const v = el.getAttribute(a);
        if (v && v[0] === '#' && map[v.slice(1)]) el.setAttribute(a, '#' + map[v.slice(1)]);
      }));
      c.querySelectorAll('[data-i18n],[data-i18n-attr]').forEach(el => { el.removeAttribute('data-i18n'); el.removeAttribute('data-i18n-attr'); });
      if (slot.dataset.clone === 'mini') slot.appendChild(c); else slot.replaceWith(c);
    });
  }
  // La pestaña del portafolio donde vive el proyecto: la de su ancla y, si no, la del botón que lo abre
  function pageFor(id) {
    const p = get(id), at = p && document.getElementById(p.at);
    const el = at || document.querySelector(`main [data-project="${id}"]`);
    return el ? el.closest('main > .page') : null;
  }
  function setPath() {
    if (active === ALL) { pathEl.innerHTML = `${say(U.viewer)}<span>/</span><b>${say(U.newTab)}</b>`; return; }
    const p = get(active), pg = pageFor(p.id);
    const sec = pg ? `${pg.dataset.page} · ${esc(plain('@page.' + pg.id))}` : say(U.portfolio);
    pathEl.innerHTML = `${sec}<span>/</span><b>${esc(plain(p.tab))}</b>`;
  }
  function render(keep) {
    if (!active) return;
    const p = active === ALL ? null : get(active);
    const top = keep ? body.scrollTop : (scrolls[active] || 0);
    body.innerHTML = p ? pageHTML(p) : launcherHTML();
    body.setAttribute('aria-labelledby', 'pvt-' + active);
    if (p) hydrate(p);
    if (reduce) body.querySelectorAll('svg').forEach(s => { if (s.pauseAnimations) s.pauseAnimations(); });
    // al abrir la ventana, el contenido espera a que la ventana termine de aparecer
    body.style.setProperty('--pjd', dlg.open && !exiting ? '0ms' : '260ms');
    if (!keep && !reduce && body.firstElementChild) body.firstElementChild.classList.add('is-in');
    body.scrollTo({ top, behavior: 'instant' });
    setPath();
    if (!p) {
      const inp = body.querySelector('.pl-find input');
      inp.value = query; filter();
      inp.addEventListener('input', () => { query = inp.value; filter(); });
    }
  }

  // ---------- eventos ----------
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0) return;
    const b = e.target.closest('[data-project]');
    if (b) { e.preventDefault(); if (state !== 'open') grab(b); launch(b.dataset.project); return; }
    // las tarjetas de "Más proyectos" se abren con un clic en cualquier parte
    const card = e.target.closest('.mini');
    if (card && !e.target.closest('a, button')) { const ob = card.querySelector('[data-project]'); if (ob) { grab(card); launch(ob.dataset.project); } }
  });
  body.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o) { open(o.dataset.open, { replace: ALL }); focusActive(); return; }
    const g = e.target.closest('[data-go]');
    if (g) {
      const id = g.dataset.go, i = tabs.indexOf(active);
      if (!tabs.includes(id)) { tabs.splice(i, 1); add(id, i); }
      scrolls[id] = 0;
      setActive(id, true);
    }
  });
  tabsEl.addEventListener('click', e => {
    const tab = e.target.closest('.pv-tab');
    if (!tab) return;
    if (e.target.closest('.pv-x')) { const was = active === tab.dataset.id; closeTab(tab.dataset.id); if (was && state === 'open') focusActive(); return; }
    if (tab.dataset.id !== active) setActive(tab.dataset.id, true);
  });
  // botón central del mouse: cierra la pestaña, como en el navegador
  tabsEl.addEventListener('auxclick', e => { const tab = e.target.closest('.pv-tab'); if (tab && e.button === 1) { e.preventDefault(); closeTab(tab.dataset.id); } });
  tabsEl.addEventListener('keydown', e => {
    const b = e.target.closest('[role="tab"]');
    if (!b) return;
    const i = tabs.indexOf(b.parentElement.dataset.id);
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    else if (e.key === 'Delete') { e.preventDefault(); closeTab(tabs[i]); if (state === 'open') focusActive(); return; }
    if (j == null) return;
    e.preventDefault();
    setActive(tabs[j], true); focusActive();
  });
  dlg.querySelector('.pv-bar').addEventListener('click', e => {
    const b = e.target.closest('[data-pv]');
    if (!b) return;
    const act = b.dataset.pv;
    if (act === 'new') {
      if (!tabs.includes(ALL)) add(ALL);
      setActive(ALL, true);
      const inp = body.querySelector('.pl-find input');
      if (inp) inp.focus({ preventScroll: true });
    } else if (act === 'copy') {
      const url = location.href.split('#')[0] + '#p-' + active;
      const fail = () => note('copyFail');
      try { navigator.clipboard.writeText(url).then(() => note('copied'), fail); } catch (err) { fail(); }
    } else if (act === 'min') minimize();
    else if (act === 'close') closeAll();
  });
  dock.addEventListener('click', () => { grab(dock); if (active && window.site) window.site.go('#p-' + active, { pv: 1 }); else if (active) open(active); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeAll(); });
  dlg.addEventListener('close', () => { if (state === 'open') closeAll(); });
  // un clic fuera de la ventana la cierra (solo si el clic empezó y terminó fuera)
  let downOut = false;
  dlg.addEventListener('pointerdown', e => { downOut = e.target === dlg; });
  dlg.addEventListener('click', e => { if (e.target === dlg && downOut) closeAll(); downOut = false; });
  document.addEventListener('langchange', () => {
    if (state === 'closed') return;
    syncTabs();
    if (state === 'open') render(true);
    updateDock();
  });
  // Las fichas de CAD usan los modelos 3D, que se cargan después: si una ya está abierta se vuelve a dibujar
  document.addEventListener('DOMContentLoaded', () => { if (state === 'open' && active && get(active) && get(active).cad) render(true); });

  window.projects = {
    has, open, hide,
    home: id => { const pg = pageFor(id); return pg ? pg.id : null; },
    // para sumar proyectos desde otros scripts: register([{ id, group, ... }])
    register: list => { list.forEach(p => { if (!byId[p.id]) LIST.push(p); }); index(); },
    T,
  };
})();
