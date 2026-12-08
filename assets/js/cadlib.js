// Biblioteca CAD: renders de los modelos con su ficha técnica.
// La cuadrícula muestra dos filas y «Ver más» despliega el resto; cada tarjeta abre su ficha en una
// pestaña del visor de proyectos (#p-cl-arm). Las fichas describen solo lo que se ve en cada modelo:
// no llevan cotas, masas ni materiales de ingeniería, solo los acabados con los que se renderizó.
(function cadlib() {
  const root = document.querySelector('[data-cadlib]');
  const P = window.projects;
  if (!root || !P) return;
  const I = window.i18n || { lang: 'es' };
  const T = P.T;
  const LI = { es: 0, en: 1, ja: 2, zh: 3 };
  const say = v => (v == null ? '' : Array.isArray(v) ? (v[LI[I.lang] || 0] != null ? v[LI[I.lang] || 0] : v[0]) : String(v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fill = (v, o) => Object.keys(o).reduce((s, k) => s.split('{' + k + '}').join(o[k]), say(v));
  const L4 = [0, 1, 2, 3];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- textos ----------
  const LIB = T('Biblioteca CAD', 'CAD library', 'CADライブラリ', 'CAD 模型库');
  const UI = {
    all: T('Todos', 'All', 'すべて', '全部'),
    more: T('Ver más · {n} modelos', 'Show more · {n} models', 'さらに表示 · {n} 件', '查看更多 · {n} 个模型'),
    less: T('Ver menos', 'Show less', '表示を減らす', '收起'),
    open: T('Ver ficha', 'View sheet', '仕様を見る', '查看规格'),
    count: T('{n} de {t} modelos', '{n} of {t} models', '{t} 件中 {n} 件を表示', '显示 {n} / {t} 个模型'),
    filter: T('Filtrar por categoría', 'Filter by category', 'カテゴリーで絞り込み', '按类别筛选'),
    full: T('Imagen completa', 'Full image', '画像を拡大', '查看大图'),
    model3d: T('Modelado 3D', '3D modeling', '3Dモデリング', '三维建模'),
  };
  // filas de la ficha y títulos de sus secciones
  const LBL = {
    code: T('Ficha', 'Sheet', 'シート', '编号'),
    type: T('Tipo', 'Type', '種類', '类型'),
    cat: T('Categoría', 'Category', 'カテゴリー', '类别'),
    sw: T('Software', 'Software', 'ソフトウェア', '软件'),
    mech: T('Principio', 'Principle', '原理', '原理'),
    fin: T('Acabados del render', 'Render finishes', 'レンダリングの外観', '渲染外观'),
    comp: T('Componentes principales', 'Main components', '主要部品', '主要部件'),
    model: T('Detalles de modelado', 'Modeling details', 'モデリングの要点', '建模细节'),
  };
  const CAT = {
    robo: T('Robótica y automotriz', 'Robotics and automotive', 'ロボット・自動車', '机器人与汽车'),
    mach: T('Maquinaria y energía', 'Machinery and energy', '機械・エネルギー', '机械与能源'),
    tool: T('Herramientas y utillaje', 'Tools and fixtures', '工具・治具', '工具与工装'),
    mech: T('Mecanismos y componentes', 'Mechanisms and components', '機構・部品', '机构与零部件'),
    prod: T('Equipos y producto', 'Equipment and products', '機器・製品', '设备与产品'),
    furn: T('Mobiliario y exterior', 'Furniture and outdoor', '家具・屋外', '家具与户外'),
  };
  // nombres cortos para los filtros; el nombre completo queda en la tarjeta, la ficha y el title del filtro
  const SHORT = {
    robo: T('Robots y autos', 'Robots & cars', 'ロボット・車', '机器人与汽车'),
    mach: T('Maquinaria', 'Machinery', '機械', '机械'),
    tool: T('Herramientas', 'Tools', '工具', '工具'),
    mech: T('Mecanismos', 'Mechanisms', '機構', '机构'),
    prod: T('Equipos', 'Equipment', '機器', '设备'),
    furn: T('Mobiliario', 'Furniture', '家具', '家具'),
  };
  const TYPE = {
    asm: T('Ensamble', 'Assembly', 'アセンブリ', '装配体'),
    part: T('Pieza', 'Part', '部品', '零件'),
    exp: T('Ensamble · vista explosionada', 'Assembly · exploded view', 'アセンブリ・分解図', '装配体 · 爆炸视图'),
    wip: T('Ensamble · captura en SolidWorks', 'Assembly · SolidWorks screenshot', 'アセンブリ・SolidWorks 画面', '装配体 · SolidWorks 截图'),
  };
  // Detalles que se ven en el modelo
  const FEAT = {
    asm: T('Ensamble de varias piezas', 'Multi-part assembly', '複数部品のアセンブリ', '多零件装配体'),
    explode: T('Vista explosionada con cada pieza separada', 'Exploded view with every part separated', '各部品を離して見せる分解図', '各零件分开展示的爆炸视图'),
    thread: T('Roscas modeladas como geometría real', 'Threads modeled as real geometry', 'ねじ山を実形状でモデリング', '螺纹按真实几何建模'),
    knurl: T('Moleteado en diamante con geometría real', 'Diamond knurling as real geometry', 'ダイヤモンドローレットを実形状でモデリング', '菱形滚花按真实几何建模'),
    pattern: T('Elementos repetidos en patrón', 'Repeated features in patterns', 'パターン化した繰り返し形状', '阵列化的重复特征'),
    chain: T('Cadenas armadas con eslabones', 'Chains built from individual links', 'リンクを連ねたチェーン', '由链节组成的链条'),
    sheet: T('Piezas de lámina dobladas', 'Bent sheet-metal parts', '板金の曲げ部品', '钣金折弯件'),
    weld: T('Bastidor de perfiles estructurales', 'Structural-profile frame', '形鋼のフレーム', '结构型材机架'),
    tube: T('Estructura de tubo doblado', 'Bent-tube frame', '曲げパイプのフレーム', '弯管框架'),
    transp: T('Piezas transparentes para ver el interior', 'Transparent parts that reveal the inside', '内部が見える透明表示', '透明零件以展示内部'),
    glass: T('Vidrio con transparencia y reflejos', 'Glass with transparency and reflections', '透過と反射のあるガラス', '带透明与反射效果的玻璃'),
    motion: T('Dos posiciones del mecanismo superpuestas', 'Two mechanism positions overlaid', '機構の2つの位置を重ねて表示', '叠加显示机构的两个位置'),
    decal: T('Calcomanías y paneles con texto', 'Decals and labeled panels', 'デカールと文字入りパネル', '贴花与带文字的面板'),
    texture: T('Apariencias con textura', 'Textured appearances', 'テクスチャ付きの外観', '带纹理的外观'),
    fillet: T('Redondeos y chaflanes en las aristas', 'Fillets and chamfers on the edges', 'エッジのフィレットと面取り', '边缘圆角与倒角'),
    import: T('Carrocería importada en IGES dentro del ensamble', 'Body imported as IGES into the assembly', 'IGES で取り込んだボディをアセンブリに統合', '以 IGES 导入车身并入装配体'),
    perf: T('Lámina perforada con patrón', 'Patterned perforated sheet', 'パターン状の穴あき板', '阵列冲孔板'),
    color: T('Un color por pieza para leer el ensamble', 'One color per part to read the assembly', '部品ごとに色分けして構成を読みやすく', '按零件着色，便于看懂装配关系'),
    airfoil: T('Perfiles aerodinámicos', 'Airfoil shapes', '翼形状', '翼型轮廓'),
    wip: T('Captura del ensamble abierto en SolidWorks', 'Screenshot of the assembly open in SolidWorks', 'SolidWorks で開いたアセンブリの画面', '在 SolidWorks 中打开的装配体截图'),
  };
  // Apariencias del render (no son especificaciones de material)
  const FIN = {
    red: T('Rojo', 'Red', '赤', '红色'), orange: T('Naranja', 'Orange', 'オレンジ', '橙色'), blue: T('Azul', 'Blue', '青', '蓝色'),
    green: T('Verde', 'Green', '緑', '绿色'), purple: T('Morado', 'Purple', '紫', '紫色'), beige: T('Beige', 'Beige', 'ベージュ', '米色'),
    white: T('Blanco', 'White', '白', '白色'), black: T('Negro', 'Black', '黒', '黑色'), graphite: T('Gris grafito', 'Graphite grey', 'グラファイトグレー', '石墨灰'),
    steel: T('Acero', 'Steel', '鋼', '钢'), ss: T('Acero inoxidable', 'Stainless steel', 'ステンレス鋼', '不锈钢'), alu: T('Aluminio', 'Aluminum', 'アルミニウム', '铝'),
    copper: T('Cobre', 'Copper', '銅', '铜'), brass: T('Latón', 'Brass', '真鍮', '黄铜'), wood: T('Madera', 'Wood', '木材', '木材'),
    glass: T('Vidrio', 'Glass', 'ガラス', '玻璃'), rubber: T('Caucho', 'Rubber', 'ゴム', '橡胶'), foam: T('Tapizado', 'Upholstery', '張り地', '软包'),
    transp: T('Transparente', 'Transparent', '透明', '透明'), colors: T('Un color por pieza', 'One color per part', '部品ごとの色分け', '按零件着色'),
  };

  // ---------- modelos ----------
  // k: nombre corto (tarjeta y pestaña) · t: título · s: resumen de una línea · d: descripción
  // m: principio de funcionamiento · c: componentes separados por «;» · g: detalles · f: acabados
  const M = [
    {
      id: 'arm', cat: 'robo', type: 'asm', w: 1200, h: 732, g: ['asm', 'pattern', 'fillet'], f: ['orange', 'black'],
      k: T('Brazo robótico', 'Robot arm', 'ロボットアーム', '机械臂'),
      t: T('Brazo robótico articulado con pinza', 'Articulated robot arm with gripper', 'グリッパー付き多関節ロボットアーム', '带夹爪的关节型机械臂'),
      s: T('Base giratoria, hombro con corona dentada y pinza de dos dedos', 'Swivel base, geared shoulder and a two-finger gripper', '旋回ベース、歯車付きの肩、2本指グリッパー', '旋转底座、带齿圈的肩部与双指夹爪'),
      d: T('Brazo antropomórfico de varios ejes: base giratoria con anclajes, hombro con corona dentada, brazo, codo con carcasa de actuador, antebrazo, muñeca y pinza de dos dedos con mordazas dentadas.', 'A multi-axis anthropomorphic arm: anchored swivel base, shoulder with a ring gear, upper arm, elbow with an actuator housing, forearm, wrist and a two-finger gripper with serrated jaws.', '多軸の垂直多関節アーム。アンカー付きの旋回ベース、リングギア付きの肩、上腕、アクチュエータハウジングのある肘、前腕、手首、ギザ付きジョーの2本指グリッパーで構成。', '多轴拟人型机械臂：带地脚的旋转底座、带齿圈的肩部、大臂、带执行器外壳的肘部、小臂、腕部，以及带齿形钳口的双指夹爪。'),
      m: T('Cadena cinemática serial de juntas rotacionales, de la base a la muñeca.', 'A serial kinematic chain of revolute joints from the base to the wrist.', 'ベースから手首まで回転関節が直列につながるリンク機構。', '从底座到腕部由旋转关节串联而成的运动链。'),
      c: T('Base con anclajes y anillo giratorio; Hombro con corona dentada; Brazo y antebrazo; Carcasa de actuador en el codo; Muñeca; Pinza de dos dedos con mordazas dentadas', 'Base with anchors and a swivel ring; Shoulder with a ring gear; Upper arm and forearm; Actuator housing at the elbow; Wrist; Two-finger gripper with serrated jaws', 'アンカーと旋回リング付きベース; リングギア付きの肩; 上腕と前腕; 肘のアクチュエータハウジング; 手首; ギザ付きジョーの2本指グリッパー', '带地脚和回转环的底座; 带齿圈的肩部; 大臂与小臂; 肘部执行器外壳; 腕部; 带齿形钳口的双指夹爪'),
    },
    {
      id: 'rc', cat: 'robo', type: 'asm', w: 1600, h: 818, g: ['asm', 'import', 'transp', 'thread'], f: ['alu', 'red', 'rubber', 'transp'],
      k: T('Suspensión RC', 'RC suspension', 'RCサスペンション', '遥控车悬挂'),
      t: T('Suspensión de auto RC', 'RC car suspension', 'RCカーのサスペンション', '遥控车悬挂系统'),
      s: T('Amortiguador roscado, brazos, eje de rueda y llanta', 'Threaded shock, arms, wheel axle and tire', 'ねじ式ダンパー、アーム、ホイール軸、タイヤ', '螺纹减震器、摆臂、轮轴与轮胎'),
      d: T('Acercamiento a la suspensión de un auto a escala: amortiguador de cuerpo roscado entre la torre y los brazos, soporte central en rojo, eje roscado de rueda y llanta con dibujo. La carrocería, importada en IGES, va encima en transparente.', 'Close-up of a scale car’s suspension: a threaded-body shock between the tower and the arms, a red central mount, a threaded wheel axle and a treaded tire. The body, imported as IGES, sits on top shown transparent.', 'スケールカーのサスペンションの拡大。タワーとアームの間のねじ式ボディのダンパー、赤いセンターマウント、ねじ付きホイール軸、トレッド付きタイヤ。IGES で取り込んだボディを上に透明表示。', '比例车模悬挂特写：位于减震塔与摆臂之间的螺纹筒身减震器、红色中央支座、带螺纹的轮轴和带花纹的轮胎。以 IGES 导入的车身以透明方式覆盖在上方。'),
      m: T('Brazos articulados con un amortiguador que controla el recorrido de la rueda.', 'Hinged arms with a shock absorber that controls wheel travel.', 'ホイールストロークをダンパーで制御するリンクアーム。', '铰接摆臂配合减震器控制车轮行程。'),
      c: T('Amortiguador de cuerpo roscado; Torre y brazos de suspensión; Soporte central (rojo); Eje roscado de rueda; Llanta con dibujo; Carrocería transparente', 'Threaded-body shock; Shock tower and suspension arms; Central mount (red); Threaded wheel axle; Treaded tire; Transparent body', 'ねじ式ボディのダンパー; ダンパータワーとサスペンションアーム; センターマウント（赤）; ねじ付きホイール軸; トレッド付きタイヤ; 透明ボディ', '螺纹筒身减震器; 减震塔与悬挂摆臂; 中央支座（红色）; 带螺纹的轮轴; 带花纹的轮胎; 透明车身'),
    },
    {
      id: 'v8', cat: 'robo', type: 'asm', w: 1600, h: 849, g: ['asm', 'pattern'], f: ['graphite', 'copper'],
      k: T('Bloque V8', 'V8 block', 'V8ブロック', 'V8 缸体'),
      t: T('Bloque de motor V8', 'V8 engine block', 'V8エンジンブロック', 'V8 发动机缸体'),
      s: T('Dos bancadas de cuatro cilindros a 90° con pistones', 'Two banks of four cylinders at 90° with pistons', '90°に配置した4気筒×2バンクとピストン', '两列四缸呈 90° 布置，含活塞'),
      d: T('Bloque simplificado de ocho cilindros: dos bancadas de cuatro a 90°, cilindros abiertos con pistones a distintas alturas y el apoyo del cigüeñal en el frente.', 'A simplified eight-cylinder block: two banks of four at 90°, open bores with pistons at different heights, and the crankshaft support at the front.', '簡略化した8気筒ブロック。4気筒ずつ2つのバンクを90°に配置し、開いたシリンダー内には高さの違うピストン、前面にクランクシャフトの支持部。', '简化的八缸缸体：两列各四缸呈 90°，敞开的缸孔中活塞处于不同高度，前端为曲轴支承。'),
      m: T('Motor en V: las dos bancadas comparten un mismo cigüeñal.', 'V engine: both banks share a single crankshaft.', 'V型エンジン：2つのバンクが1本のクランクシャフトを共有。', 'V 型发动机：两列气缸共用一根曲轴。'),
      c: T('Bloque con dos bancadas a 90°; Ocho cilindros; Pistones; Apoyo del cigüeñal', 'Block with two banks at 90°; Eight cylinders; Pistons; Crankshaft support', '90°の2バンクを持つブロック; 8つのシリンダー; ピストン; クランクシャフト支持部', '两列呈 90° 的缸体; 八个气缸; 活塞; 曲轴支承'),
    },
    {
      id: 'wind', cat: 'mach', type: 'asm', w: 1600, h: 978, g: ['asm', 'airfoil', 'transp', 'pattern'], f: ['graphite', 'transp'],
      k: T('Aerogenerador', 'Wind turbine', '風力タービン', '风力发电机'),
      t: T('Aerogenerador de eje horizontal', 'Horizontal-axis wind turbine', '水平軸風力タービン', '水平轴风力发电机'),
      s: T('Rotor tripala, góndola y torre tubular', 'Three-blade rotor, nacelle and tubular tower', '3枚翼ローター、ナセル、管状タワー', '三叶转子、机舱与管状塔架'),
      d: T('Aerogenerador de tres palas con perfil aerodinámico, buje con nariz, góndola transparente que deja ver sus componentes internos y torre tubular sobre una brida de cimentación con pernos.', 'A three-blade turbine with airfoil blades, a hub with a spinner, a transparent nacelle that shows its internal components, and a tubular tower on a bolted foundation flange.', '翼形の3枚ブレード、スピナー付きハブ、内部部品が見える透明なナセル、ボルト締めの基礎フランジに立つ管状タワーで構成した風力タービン。', '三叶风力发电机：翼型叶片、带导流罩的轮毂、可看到内部部件的透明机舱，以及立于螺栓连接基础法兰上的管状塔架。'),
      m: T('El rotor convierte el viento en giro; la góndola aloja la transmisión y el generador.', 'The rotor turns wind into rotation; the nacelle houses the drivetrain and the generator.', 'ローターが風を回転に変え、ナセルに伝動装置と発電機を収める。', '转子将风能转换为旋转，机舱内装有传动系统和发电机。'),
      c: T('Tres palas; Buje con nariz; Góndola transparente; Torre tubular; Brida de cimentación con pernos', 'Three blades; Hub with spinner; Transparent nacelle; Tubular tower; Bolted foundation flange', '3枚のブレード; スピナー付きハブ; 透明なナセル; 管状タワー; ボルト締め基礎フランジ', '三片叶片; 带导流罩的轮毂; 透明机舱; 管状塔架; 螺栓连接的基础法兰'),
    },
    {
      id: 'shred', cat: 'mach', type: 'asm', w: 1600, h: 1046, g: ['asm', 'sheet', 'weld'], f: ['white', 'blue'],
      k: T('Trituradora', 'Shredder', '破砕機', '破碎机'),
      t: T('Trituradora de doble eje', 'Twin-shaft shredder', '二軸破砕機', '双轴破碎机'),
      s: T('Tolva, caja de corte, reductor y motor sobre mesa', 'Hopper, cutting box, gearbox and motor on a table', 'ホッパー、破砕ボックス、減速機、モーターを架台に搭載', '料斗、刀箱、减速机与电机装在机架上'),
      d: T('Máquina sobre mesa estructural: tolva de alimentación, caja de corte con dos ejes en chumaceras, acople, reductor y motor eléctrico. Debajo lleva un cajón colector y un módulo con salida circular.', 'A machine on a structural table: feed hopper, cutting box with two shafts on bearing blocks, coupling, gearbox and electric motor. Below sit a collection drawer and a module with a round outlet.', '構造架台上の機械。投入ホッパー、軸受で支えた2本の軸を持つ破砕ボックス、カップリング、減速機、電動モーター。下には回収引き出しと丸い排出口のあるモジュール。', '安装在结构机架上的设备：进料料斗、两根轴由轴承座支承的刀箱、联轴器、减速机和电机。下方设有收集抽屉和带圆形出口的模块。'),
      m: T('El motor impulsa los ejes de corte a través del reductor y el acople.', 'The motor drives the cutting shafts through the gearbox and the coupling.', 'モーターが減速機とカップリングを介して破砕軸を駆動。', '电机经减速机和联轴器驱动刀轴。'),
      c: T('Tolva de alimentación; Caja de corte con dos ejes y chumaceras; Acople; Reductor; Motor eléctrico; Mesa con contraventeo en X y cubierta ranurada; Cajón colector; Módulo con salida circular', 'Feed hopper; Cutting box with two shafts and bearing blocks; Coupling; Gearbox; Electric motor; Table with X-bracing and a slotted top; Collection drawer; Module with a round outlet', '投入ホッパー; 2軸と軸受付きの破砕ボックス; カップリング; 減速機; 電動モーター; X形ブレースと溝付き天板の架台; 回収引き出し; 丸い排出口のモジュール', '进料料斗; 带两根轴和轴承座的刀箱; 联轴器; 减速机; 电机; 带 X 形斜撑和槽形台面的机架; 收集抽屉; 带圆形出口的模块'),
    },
    {
      id: 'cpm', cat: 'prod', type: 'asm', w: 1600, h: 700, g: ['asm', 'decal'], f: ['beige', 'green', 'ss'],
      k: T('Equipo CPM', 'CPM machine', 'CPM装置', 'CPM 设备'),
      t: T('Equipo de movimiento pasivo continuo (CPM) para rodilla', 'Continuous passive motion (CPM) machine for the knee', '膝用CPM（持続的他動運動）装置', '膝关节持续被动运动（CPM）设备'),
      s: T('Bastidor articulado sobre riel con consola de control', 'Hinged frame on a rail with a control console', 'レール上のリンクフレームと操作コンソール', '导轨上的铰接框架与控制台'),
      d: T('Equipo de rehabilitación que flexiona y extiende la pierna: bastidor de barras articuladas sobre una base con riel lineal, soporte para la pierna, plantilla para el pie y consola de control con pantalla y botones.', 'Rehabilitation equipment that flexes and extends the leg: a frame of hinged bars on a base with a linear rail, a leg cradle, a foot plate, and a control console with a display and buttons.', '脚の曲げ伸ばしを行うリハビリ機器。リニアレール付きベース上のリンクフレーム、脚の受け、足板、表示部とボタンのある操作コンソール。', '用于屈伸腿部的康复设备：带直线导轨底座上的铰接杆框架、腿托、脚踏板，以及带显示屏和按键的控制台。'),
      m: T('Las barras articuladas se desplazan sobre el riel y convierten ese avance en flexión y extensión de la rodilla.', 'The hinged bars travel along the rail and turn that travel into knee flexion and extension.', 'リンクがレール上を移動し、その動きを膝の屈曲・伸展に変える。', '铰接杆沿导轨移动，将直线运动转化为膝关节的屈伸。'),
      c: T('Base con riel lineal; Bastidor de barras articuladas con rodillos; Soporte para la pierna; Plantilla para el pie; Consola de control con pantalla; Asa', 'Base with a linear rail; Frame of hinged bars with rollers; Leg cradle; Foot plate; Control console with display; Handle', 'リニアレール付きベース; ローラー付きリンクフレーム; 脚の受け; 足板; 表示部付き操作コンソール; 取っ手', '带直线导轨的底座; 带滚轮的铰接杆框架; 腿托; 脚踏板; 带显示屏的控制台; 提手'),
    },
    {
      id: 'link', cat: 'mech', type: 'asm', w: 1600, h: 914, g: ['asm', 'color', 'motion', 'transp'], f: ['colors', 'transp'],
      k: T('Mecanismo articulado', 'Linkage', 'リンク機構', '连杆机构'),
      t: T('Mecanismo articulado de manivela y corredera', 'Crank and slider linkage', 'クランク・スライダーリンク機構', '曲柄滑块连杆机构'),
      s: T('Manivela, bielas, palanca ranurada y corredera sobre riel', 'Crank, links, slotted lever and a slider on a rail', 'クランク、リンク、溝付きレバー、レール上のスライダー', '曲柄、连杆、槽形摇杆与导轨滑块'),
      d: T('Mecanismo plano de varias barras sobre una placa transparente: una manivela con manija mueve bielas, una palanca ranurada y una corredera sobre riel; el balancín de salida aparece en dos posiciones.', 'A planar multi-bar linkage on a transparent plate: a hand crank drives links, a slotted lever and a slider on a rail; the output rocker is shown in two positions.', '透明プレート上の平面多節リンク。ハンドル付きクランクがリンク、溝付きレバー、レール上のスライダーを動かし、出力側の揺動リンクを2つの位置で表示。', '装在透明板上的平面多杆机构：带手柄的曲柄驱动连杆、槽形摇杆和导轨滑块；输出摇杆以两个位置显示。'),
      m: T('Convierte el giro continuo de la manivela en la oscilación del balancín de salida.', 'Turns the crank’s continuous rotation into the oscillation of the output rocker.', 'クランクの連続回転を出力リンクの揺動に変換。', '将曲柄的连续转动转换为输出摇杆的摆动。'),
      c: T('Manivela con manija (verde); Bielas (amarillo); Palanca ranurada (magenta); Corredera sobre riel (rojo); Bloque deslizante (azul); Balancín de salida (cian); Placa base transparente', 'Crank with handle (green); Links (yellow); Slotted lever (magenta); Slider on a rail (red); Sliding block (blue); Output rocker (cyan); Transparent base plate', 'ハンドル付きクランク（緑）; リンク（黄）; 溝付きレバー（マゼンタ）; レール上のスライダー（赤）; スライドブロック（青）; 出力揺動リンク（シアン）; 透明ベースプレート', '带手柄的曲柄（绿色）; 连杆（黄色）; 槽形摇杆（品红）; 导轨滑块（红色）; 滑块（蓝色）; 输出摇杆（青色）; 透明底板'),
    },
    {
      id: 'vise-red', cat: 'tool', type: 'asm', w: 1600, h: 980, g: ['asm', 'fillet', 'texture'], f: ['red', 'steel'],
      k: T('Tornillo de banco giratorio', 'Swivel bench vise', '回転式ベンチバイス', '旋转台虎钳'),
      t: T('Tornillo de banco con base giratoria', 'Swivel-base bench vise', '回転ベース付きベンチバイス', '带旋转底座的台虎钳'),
      s: T('Yunque, mordazas de acero y bloqueo de giro', 'Anvil, steel jaws and a swivel lock', 'アンビル、鋼製ジョー、旋回ロック', '砧台、钢制钳口与旋转锁紧'),
      d: T('Tornillo de banco con cuerpo de fundición, yunque, placas de mordaza de acero, husillo con maneral en T y base giratoria con palanca de bloqueo, anclada a la mesa con orejas atornilladas.', 'A bench vise with a cast body, an anvil, steel jaw plates, a screw with a T-bar handle and a swivel base with a locking lever, anchored to the bench through bolted lugs.', '鋳物の本体、アンビル、鋼製ジョープレート、Tバーハンドル付きのねじ、ロックレバー付きの回転ベースを備え、ボルト締めの耳で作業台に固定するベンチバイス。', '台虎钳：铸造钳身、砧台、钢制钳口板、带 T 形手柄的丝杠，以及带锁紧手柄的旋转底座，通过螺栓耳座固定在工作台上。'),
      m: T('Husillo de rosca: al girar el maneral, la mordaza móvil avanza y aprieta la pieza; la base gira y se bloquea con la palanca.', 'Power screw: turning the handle advances the moving jaw to clamp the part; the base swivels and locks with the lever.', '送りねじ：ハンドルを回すと可動ジョーが進んで工作物を締め付け、ベースは回転してレバーで固定。', '丝杠传动：转动手柄，活动钳口前进夹紧工件；底座可旋转并用手柄锁紧。'),
      c: T('Cuerpo con yunque; Mordaza fija y mordaza móvil; Placas de mordaza de acero; Husillo con maneral en T; Base giratoria con palanca de bloqueo; Tornillería de anclaje', 'Body with anvil; Fixed and moving jaws; Steel jaw plates; Screw with T-bar handle; Swivel base with locking lever; Anchor bolts', 'アンビル付き本体; 固定ジョーと可動ジョー; 鋼製ジョープレート; Tバーハンドル付きねじ; ロックレバー付き回転ベース; 固定ボルト', '带砧台的钳身; 固定钳口与活动钳口; 钢制钳口板; 带 T 形手柄的丝杠; 带锁紧手柄的旋转底座; 地脚螺栓'),
    },
    {
      id: 'toggle', cat: 'mech', type: 'asm', w: 1600, h: 913, g: ['asm', 'color', 'sheet'], f: ['colors', 'brass', 'rubber'],
      k: T('Sujetador de palanca', 'Toggle clamp', 'トグルクランプ', '肘节夹钳'),
      t: T('Sujetador de palanca acodada de empuje', 'Push-pull toggle clamp', 'プッシュプル式トグルクランプ', '推拉式肘节夹钳'),
      s: T('Palanca, eslabones y émbolo con tope de goma', 'Lever, links and a plunger with a rubber tip', 'レバー、リンク、ゴムチップ付きプランジャー', '手柄、连杆与带橡胶头的推杆'),
      d: T('Sujetador para fijar piezas en plantillas: la palanca mueve un par de eslabones que empujan el émbolo a través de un buje guía. Termina en un tope de goma y se monta con una base con barrenos.', 'A clamp for holding parts in jigs: the lever moves a pair of links that push the plunger through a guide bushing. It ends in a rubber tip and mounts on a drilled base.', '治具で部品を固定するクランプ。レバーが一対のリンクを動かし、ガイドブッシュを通してプランジャーを押し出す。先端はゴムチップで、穴あきベースで取り付ける。', '用于在夹具中固定工件的夹钳：手柄带动一对连杆，经导向衬套推动推杆。推杆末端为橡胶头，通过带孔底座安装。'),
      m: T('Mecanismo de rodillera (toggle): al pasar el punto muerto se bloquea y sostiene la fuerza sin soltarse.', 'Toggle mechanism: once past dead center it locks and holds the force without backing off.', 'トグル機構：死点を越えるとロックされ、力を保持したまま緩まない。', '肘节机构：越过死点后自锁，保持夹紧力不松脱。'),
      c: T('Base con barrenos de montaje; Buje guía; Émbolo; Tope de goma; Eslabones; Palanca; Pernos de articulación', 'Base with mounting holes; Guide bushing; Plunger; Rubber tip; Links; Lever; Pivot pins', '取付穴付きベース; ガイドブッシュ; プランジャー; ゴムチップ; リンク; レバー; ピボットピン', '带安装孔的底座; 导向衬套; 推杆; 橡胶头; 连杆; 手柄; 铰接销'),
    },
    {
      id: 'ratchet', cat: 'mech', type: 'asm', w: 1600, h: 1089, g: ['asm', 'color'], f: ['green', 'copper', 'steel'],
      k: T('Polea con trinquete', 'Ratchet pulley block', 'ラチェット滑車', '棘轮滑轮'),
      t: T('Polea con gancho y trinquete', 'Hook pulley block with ratchet', 'ラチェット付きフック滑車', '带棘轮的吊钩滑轮'),
      s: T('Rueda dentada, uñeta, gancho y placas laterales', 'Ratchet wheel, pawl, hook and side plates', 'ラチェットホイール、爪、フック、側板', '棘轮、棘爪、吊钩与侧板'),
      d: T('Motón con placas laterales, polea interior y gancho, con freno de trinquete: la uñeta engrana con la rueda dentada para que la carga no regrese.', 'A pulley block with side plates, an inner sheave and a hook, plus a ratchet brake: the pawl engages the toothed wheel so the load can’t run back.', '側板、内部の滑車、フックを持つ滑車ブロックにラチェットブレーキを装備。爪が歯車にかみ合い、荷が戻らない。', '带侧板、内置滑轮和吊钩的滑轮组，配有棘轮制动：棘爪与棘轮啮合，防止载荷回落。'),
      m: T('Trinquete y uñeta: deja girar en un sentido y bloquea el contrario.', 'Ratchet and pawl: it allows rotation one way and locks the other.', 'ラチェットと爪：一方向の回転を許し、逆方向をロック。', '棘轮与棘爪：允许单向转动，锁止反向转动。'),
      c: T('Placas laterales; Polea interior; Gancho; Rueda de trinquete; Uñeta; Ejes, separadores y tuercas', 'Side plates; Inner sheave; Hook; Ratchet wheel; Pawl; Shafts, spacers and nuts', '側板; 内部の滑車; フック; ラチェットホイール; 爪; 軸・スペーサー・ナット', '侧板; 内置滑轮; 吊钩; 棘轮; 棘爪; 轴、隔套与螺母'),
    },
    {
      id: 'drums', cat: 'mach', type: 'asm', w: 1600, h: 892, g: ['asm', 'weld', 'pattern'], f: ['blue', 'black'],
      k: T('Tambores rotatorios', 'Rotary drums', '回転ドラム', '旋转滚筒'),
      t: T('Tambores rotatorios en cascada', 'Cascading rotary drums', 'カスケード式回転ドラム', '级联式旋转滚筒'),
      s: T('Tres tambores inclinados, tolva y transmisión por poleas', 'Three inclined drums, a hopper and a pulley drive', '傾斜した3つのドラム、ホッパー、プーリー駆動', '三个倾斜滚筒、料斗与带轮传动'),
      d: T('Tres tambores en cascada sobre un bastidor inclinado de perfil tubular, alimentados por una tolva. Un solo motor los mueve con poleas de rayos y una polea intermedia.', 'Three drums in cascade on an inclined tubular-profile frame, fed by a hopper. A single motor drives them through spoked pulleys and an intermediate pulley.', '角パイプの傾斜フレームに3つのドラムを段状に並べ、ホッパーから投入。1台のモーターがスポーク付きプーリーと中間プーリーで駆動。', '三个滚筒呈级联布置在倾斜的方管框架上，由料斗进料。一台电机通过辐条带轮和中间带轮驱动。'),
      m: T('Transmisión por poleas y banda desde un solo motor.', 'Belt-and-pulley drive from a single motor.', '1台のモーターからのベルト・プーリー伝動。', '由一台电机经皮带和带轮传动。'),
      c: T('Tolva de alimentación; Tres tambores con aros de refuerzo; Poleas de rayos en cada eje; Polea intermedia; Motor eléctrico; Bastidor inclinado de perfil tubular', 'Feed hopper; Three drums with reinforcing rings; Spoked pulley on each shaft; Intermediate pulley; Electric motor; Inclined tubular-profile frame', '投入ホッパー; 補強リング付きの3つのドラム; 各軸のスポーク付きプーリー; 中間プーリー; 電動モーター; 角パイプの傾斜フレーム', '进料料斗; 带加强环的三个滚筒; 各轴上的辐条带轮; 中间带轮; 电机; 倾斜的方管框架'),
    },
    {
      id: 'tank', cat: 'mach', type: 'asm', w: 1600, h: 1286, g: ['asm', 'decal'], f: ['ss', 'black'],
      k: T('Tanque con bomba', 'Tank with pump', 'ポンプ付きタンク', '带泵储罐'),
      t: T('Tanque de proceso con bomba', 'Process tank with pump', 'ポンプ付きプロセスタンク', '带泵的工艺罐'),
      s: T('Tanque inoxidable, tablero de control y bomba de descarga', 'Stainless tank, control panel and discharge pump', 'ステンレスタンク、操作パネル、排出ポンプ', '不锈钢罐、控制面板与排料泵'),
      d: T('Tanque cilíndrico de acero inoxidable sobre tres patas con refuerzos: tapa abatible con perilla, tablero de control, manija lateral y una salida inferior con conexión de abrazadera y codo que baja a la bomba.', 'A cylindrical stainless-steel tank on three braced legs: hinged lid with a knob, control panel, side handle, and a bottom outlet with a clamp fitting and an elbow down to the pump.', '補強付き3本脚のステンレス製円筒タンク。ノブ付きの開閉式の蓋、操作パネル、側面の取っ手、クランプ継手とエルボでポンプへつながる底部出口。', '立于三条带撑杆支腿上的圆柱形不锈钢罐：带旋钮的翻盖、控制面板、侧面把手，以及经卡箍接头和弯头通往泵的底部出口。'),
      m: T('La bomba toma el líquido por la salida inferior del tanque.', 'The pump draws the liquid from the tank’s bottom outlet.', 'ポンプがタンク底部の出口から液体を吸い込む。', '泵从罐底出口抽取液体。'),
      c: T('Tanque cilíndrico de acero inoxidable; Tapa abatible con perilla; Tablero de control; Manija lateral; Salida con abrazadera y codo; Bomba con base; Tres patas con refuerzos', 'Cylindrical stainless-steel tank; Hinged lid with knob; Control panel; Side handle; Outlet with clamp and elbow; Pump with base; Three braced legs', 'ステンレス製円筒タンク; ノブ付き開閉蓋; 操作パネル; 側面の取っ手; クランプとエルボ付き出口; 台座付きポンプ; 補強付き3本脚', '圆柱形不锈钢罐; 带旋钮的翻盖; 控制面板; 侧面把手; 带卡箍和弯头的出口; 带底座的泵; 三条带撑杆的支腿'),
    },
    {
      id: 'gym', cat: 'prod', type: 'wip', w: 1152, h: 1360, g: ['asm', 'weld', 'wip'], f: ['blue', 'graphite', 'foam'],
      k: T('Máquina de gimnasio', 'Gym machine', 'トレーニングマシン', '健身器械'),
      t: T('Máquina de gimnasio de carga con discos', 'Plate-loaded gym machine', 'プレートロード式トレーニングマシン', '挂片式健身器械'),
      s: T('Brazos pivotantes con rodillo y asiento tapizado', 'Pivoting arms with a roller pad and an upholstered seat', 'ローラーパッド付きの回転アームと張り地の座面', '带滚筒垫的摆臂与软包座椅'),
      d: T('Ensamble final de una máquina de fuerza: estructura de perfil con placas base, brazos pivotantes con rodillo acolchado y barrenos de ajuste, cuernos para discos, y asiento y respaldo tapizados.', 'Final assembly of a strength machine: a profile frame with base plates, pivoting arms with a padded roller and adjustment holes, plate-loading horns, and an upholstered seat and backrest.', '筋力トレーニングマシンの最終アセンブリ。ベースプレート付きの形鋼フレーム、ローラーパッドと調整穴のある回転アーム、プレート用ホーン、張り地の座面と背もたれ。', '力量训练器械的总装配：带底板的型材框架、带软垫滚筒和调节孔的摆臂、挂片杆，以及软包座椅和靠背。'),
      m: T('Brazos de palanca que pivotan sobre la estructura; la carga va en los cuernos y la posición se ajusta con pasadores.', 'Lever arms pivot on the frame; plates load onto the horns and the position is set with pins.', 'レバーアームがフレーム上で回転。プレートはホーンに載せ、位置はピンで調整。', '杠杆臂绕机架转动；配重片挂在挂片杆上，位置用插销调节。'),
      c: T('Estructura de perfil con placas base; Brazos pivotantes (azul); Rodillo acolchado; Barrenos y pasadores de ajuste; Cuernos para discos; Asiento y respaldo tapizados', 'Profile frame with base plates; Pivoting arms (blue); Padded roller; Adjustment holes and pins; Plate-loading horns; Upholstered seat and backrest', 'ベースプレート付き形鋼フレーム; 回転アーム（青）; ローラーパッド; 調整穴とピン; プレート用ホーン; 張り地の座面と背もたれ', '带底板的型材框架; 摆臂（蓝色）; 软垫滚筒; 调节孔与插销; 挂片杆; 软包座椅和靠背'),
    },
    {
      id: 'grill', cat: 'prod', type: 'exp', w: 1600, h: 940, g: ['explode', 'sheet', 'pattern'], f: ['ss', 'black'],
      k: T('Asador', 'Grill', 'グリル', '烤炉'),
      t: T('Asador de acero inoxidable', 'Stainless-steel grill', 'ステンレス製グリル', '不锈钢烤炉'),
      s: T('Vista explosionada: tapa, parrilla, difusor, cuerpo y charola', 'Exploded view: lid, grate, diffuser, body and tray', '分解図：蓋、焼き網、ディフューザー、本体、トレー', '爆炸视图：盖、烤网、导流板、炉体与托盘'),
      d: T('Vista explosionada de un asador: tapa con manija, parrilla de varillas, difusor perforado, cuerpo con tubo interior, charola de escurrimiento y perilla de control.', 'Exploded view of a grill: lid with handle, rod grate, perforated diffuser, body with an inner tube, drip tray and control knob.', 'グリルの分解図。取っ手付きの蓋、丸棒の焼き網、穴あきディフューザー、内部パイプのある本体、油受けトレー、操作ノブ。', '烤炉爆炸视图：带把手的盖、圆棒烤网、冲孔导流板、带内管的炉体、接油盘和控制旋钮。'),
      c: T('Tapa con manija; Parrilla de varillas; Difusor perforado; Cuerpo con tubo interior; Charola de escurrimiento; Perilla de control', 'Lid with handle; Rod grate; Perforated diffuser; Body with inner tube; Drip tray; Control knob', '取っ手付きの蓋; 丸棒の焼き網; 穴あきディフューザー; 内部パイプ付き本体; 油受けトレー; 操作ノブ', '带把手的盖; 圆棒烤网; 冲孔导流板; 带内管的炉体; 接油盘; 控制旋钮'),
    },
    {
      id: 'wing', cat: 'tool', type: 'asm', w: 1600, h: 1107, g: ['asm', 'weld', 'airfoil'], f: ['colors'],
      k: T('Utillaje para ala', 'Wing fixture', '翼用治具', '机翼工装'),
      t: T('Utillaje de soporte para ala', 'Wing support fixture', '翼用サポート治具', '机翼支撑工装'),
      s: T('Columna con manivela, sujeción de raíz y soporte secundario', 'Column with hand crank, root clamp and a second support', 'クランク付きコラム、翼根クランプ、補助サポート', '带手摇柄的立柱、翼根夹具与辅助支撑'),
      d: T('Carro sobre ruedas para sostener un ala: columna con cartelas, carro deslizante con manivela y polea superior para ajustar la sujeción en la raíz, y un segundo soporte a lo largo de la base.', 'A wheeled dolly to hold a wing: a gusseted column, a sliding carriage with a hand crank and a top pulley to set the root clamp, and a second support along the base.', '翼を支えるキャスター付き台車。リブ付きのコラム、翼根クランプの位置を合わせるクランクと上部プーリー付きのスライドキャリッジ、ベースに沿った2つ目のサポート。', '用于支撑机翼的带轮推车：带肋板的立柱、配手摇柄和顶部滑轮用于调整翼根夹具的滑动托架，以及沿底座布置的第二个支撑。'),
      m: T('Un carro deslizante en la columna, accionado con manivela y polea, ajusta la posición de la sujeción.', 'A carriage slides on the column, driven by a crank and a pulley, to set the clamp position.', 'クランクとプーリーで駆動するスライドキャリッジがコラム上を動き、クランプ位置を調整。', '托架由手摇柄和滑轮驱动，沿立柱滑动以调整夹具位置。'),
      c: T('Base larga con ruedas; Columna con cartelas; Carro deslizante con manivela; Polea superior; Sujeción de raíz (naranja); Soporte secundario con señal de advertencia; Ala (pieza de trabajo)', 'Long base on casters; Gusseted column; Sliding carriage with hand crank; Top pulley; Root clamp (orange); Second support with a warning sign; Wing (workpiece)', 'キャスター付きの長いベース; リブ付きコラム; クランク付きスライドキャリッジ; 上部プーリー; 翼根クランプ（オレンジ）; 警告標識付きの補助サポート; 翼（ワーク）', '带脚轮的长底座; 带肋板的立柱; 带手摇柄的滑动托架; 顶部滑轮; 翼根夹具（橙色）; 带警示标志的辅助支撑; 机翼（工件）'),
    },
    {
      id: 'press', cat: 'tool', type: 'asm', w: 1600, h: 1048, g: ['asm', 'color'], f: ['purple', 'copper', 'steel', 'wood'],
      k: T('Prensa de palanca', 'Lever press', 'レバープレス', '杠杆压力机'),
      t: T('Prensa manual de palanca con utillaje', 'Hand lever press with fixture', '治具付き手動レバープレス', '带夹具的手动杠杆压力机'),
      s: T('Bastidor en C, palanca con esfera y cabezal de presión', 'C-frame, ball-knob lever and press head', 'Cフレーム、ボールノブ付きレバー、プレスヘッド', 'C 形机架、球头手柄与压头'),
      d: T('Prensa de banco con bastidor en C aligerado: una palanca con esfera baja el vástago a través de un eslabón articulado. En la base, un utillaje con manija de madera posiciona la pieza a presionar.', 'A bench press with a lightened C-frame: a ball-knob lever lowers the ram through a hinged link. On the base, a fixture with a wooden handle positions the part being pressed.', '肉抜きしたCフレームの卓上プレス。ボールノブ付きレバーがリンクを介してラムを下げる。ベース上の木製ハンドル付き治具でプレスする部品を位置決め。', '带减重孔的 C 形机架台式压力机：球头手柄通过铰接连杆压下压杆。底座上带木柄的夹具用于定位待压零件。'),
      m: T('Palanca y eslabón que multiplican la fuerza de la mano sobre el vástago.', 'A lever and a link multiply the hand’s force on the ram.', 'レバーとリンクで手の力を増幅してラムに伝える。', '杠杆与连杆放大手部施加在压杆上的力。'),
      c: T('Bastidor en C con aligeramientos; Palanca con esfera; Eslabones y articulación; Vástago con camisa estriada; Cabezal y pieza de trabajo; Utillaje con manija de madera; Placa base con barrenos', 'Lightened C-frame; Ball-knob lever; Links and joint; Ram with a ribbed sleeve; Head and workpiece; Fixture with wooden handle; Base plate with holes', '肉抜きCフレーム; ボールノブ付きレバー; リンクと関節; リブ付きスリーブのラム; ヘッドとワーク; 木製ハンドル付き治具; 穴付きベースプレート', '带减重孔的 C 形机架; 球头手柄; 连杆与铰接; 带肋套筒的压杆; 压头与工件; 带木柄的夹具; 带孔底板'),
    },
    {
      id: 'bender', cat: 'tool', type: 'asm', w: 1600, h: 781, g: ['asm', 'sheet'], f: ['steel', 'beige'],
      k: T('Herramienta de palanca', 'Lever tool', 'レバー工具', '杠杆工具'),
      t: T('Herramienta de palanca compuesta con mordazas en V', 'Compound-lever tool with V-jaws', 'V形ジョー付き複合レバー工具', '带 V 形钳口的复合杠杆工具'),
      s: T('Brazo aligerado, dado semicircular y husillo con resorte', 'Lightened arm, semicircular die and a spring-loaded screw', '肉抜きアーム、半円ダイ、ばね付きねじ', '减重臂、半圆模与带弹簧的丝杠'),
      d: T('Herramienta manual sobre un bastidor de tubo rectangular: un brazo largo con aligeramientos y un eslabón de reacción mueven un dado semicircular con mordazas dentadas en V; un husillo con resorte y manivela cierra la sujeción.', 'A hand tool on a rectangular-tube frame: a long lightened arm and a reaction link move a semicircular die with serrated V-jaws; a spring-loaded screw with a crank closes the clamp.', '角パイプのフレーム上の手動工具。肉抜きした長いアームと反力リンクが、ギザ付きV形ジョーを持つ半円ダイを動かし、ばね付きのクランクねじでクランプを閉じる。', '装在矩形管机架上的手动工具：带减重孔的长臂和反力连杆带动带齿形 V 钳口的半圆模；带弹簧和曲柄的丝杠用于夹紧。'),
      m: T('Palanca compuesta: el brazo largo y el eslabón de reacción multiplican la fuerza sobre las mordazas.', 'Compound lever: the long arm and the reaction link multiply the force on the jaws.', '複合レバー：長いアームと反力リンクでジョーにかかる力を増幅。', '复合杠杆：长臂与反力连杆放大作用在钳口上的力。'),
      c: T('Bastidor de tubo rectangular; Brazo con aligeramientos; Eslabón de reacción; Dado semicircular; Mordazas dentadas en V; Husillo con resorte y manivela; Pernos de articulación', 'Rectangular-tube frame; Lightened arm; Reaction link; Semicircular die; Serrated V-jaws; Spring-loaded screw with crank; Pivot pins', '角パイプフレーム; 肉抜きアーム; 反力リンク; 半円ダイ; ギザ付きV形ジョー; クランク付きばねねじ; ピボットピン', '矩形管机架; 减重臂; 反力连杆; 半圆模; 齿形 V 钳口; 带曲柄的弹簧丝杠; 铰接销'),
    },
    {
      id: 'drill-vise', cat: 'tool', type: 'asm', w: 1600, h: 830, g: ['asm', 'thread', 'color'], f: ['colors'],
      k: T('Prensa para taladro', 'Drill press vise', 'ボール盤バイス', '钻床虎钳'),
      t: T('Prensa para taladro', 'Drill press vise', 'ボール盤用バイス', '钻床虎钳'),
      s: T('Husillo roscado, mordaza móvil y maneral en T', 'Lead screw, moving jaw and T-handle', '送りねじ、可動ジョー、Tハンドル', '丝杠、活动钳口与 T 形手柄'),
      d: T('Prensa de máquina para sujetar piezas en el taladro: cuerpo con guía y mordaza fija, mordaza móvil, husillo con rosca modelada y maneral en T con esferas en los extremos, sobre una placa base.', 'A machine vise for holding parts on a drill press: a body with a guideway and fixed jaw, a moving jaw, a lead screw with modeled threads, and a T-handle with ball ends, on a base plate.', 'ボール盤で工作物を固定するマシンバイス。ガイドと固定ジョー付きの本体、可動ジョー、ねじ山をモデリングした送りねじ、両端に球の付いたTハンドルをベースプレートに搭載。', '用于在钻床上夹持工件的机用虎钳：带导轨和固定钳口的钳身、活动钳口、建出螺纹的丝杠，以及两端带球头的 T 形手柄，安装在底板上。'),
      m: T('El husillo de rosca desplaza la mordaza móvil sobre la guía del cuerpo.', 'The lead screw moves the jaw along the body’s guideway.', '送りねじが本体のガイドに沿って可動ジョーを動かす。', '丝杠带动活动钳口沿钳身导轨移动。'),
      c: T('Cuerpo con guía y mordaza fija; Mordaza móvil; Husillo roscado; Maneral en T con esferas; Tornillo de fijación; Placa base', 'Body with guideway and fixed jaw; Moving jaw; Threaded lead screw; T-handle with ball ends; Set screw; Base plate', 'ガイドと固定ジョー付き本体; 可動ジョー; 送りねじ; 球付きTハンドル; 止めねじ; ベースプレート', '带导轨和固定钳口的钳身; 活动钳口; 丝杠; 带球头的 T 形手柄; 紧定螺钉; 底板'),
    },
    {
      id: 'vise-black', cat: 'tool', type: 'wip', w: 1600, h: 752, g: ['asm', 'fillet', 'wip'], f: ['black', 'steel', 'red'],
      k: T('Tornillo con prensa de mesa', 'Clamp-on bench vise', 'クランプ式バイス', '夹装式台虎钳'),
      t: T('Tornillo de banco con prensa de mesa', 'Bench vise with a table clamp', 'テーブルクランプ付きベンチバイス', '带台面夹紧装置的台虎钳'),
      s: T('Mordazas atornilladas, maneral y tornillo de fijación a la mesa', 'Bolted jaw plates, handle and a table-clamp screw', 'ねじ止めジョー、ハンドル、テーブル固定ねじ', '螺钉固定钳口板、手柄与台面紧固螺杆'),
      d: T('Tornillo de banco que se fija al borde de la mesa con un tornillo de prensa con maneral en T y arandelas. Lleva placas de mordaza atornilladas y un maneral con empuñadura roja. Es una captura del ensamble abierto en SolidWorks.', 'A bench vise that clamps to the table edge with a T-handle clamp screw and washers. It has bolted jaw plates and a handle with a red grip. This is a screenshot of the assembly open in SolidWorks.', 'Tハンドル付きの締め付けねじとワッシャーで作業台の縁に固定するベンチバイス。ねじ止めのジョープレートと赤いグリップのハンドル付き。SolidWorks で開いたアセンブリの画面。', '台虎钳通过带 T 形手柄的夹紧螺杆和垫圈固定在台面边缘，配有螺钉固定的钳口板和红色握把手柄。此图为在 SolidWorks 中打开的装配体截图。'),
      m: T('Un husillo con maneral cierra las mordazas y un tornillo inferior lo sujeta a la mesa.', 'A screw with a handle closes the jaws and a lower screw clamps it to the table.', 'ハンドル付きのねじでジョーを閉じ、下側のねじで作業台に固定。', '带手柄的丝杠夹紧钳口，下方螺杆将其固定在台面上。'),
      c: T('Cuerpo; Placas de mordaza con tornillos; Maneral con empuñadura roja; Tornillo de prensa con maneral en T; Arandelas y tuerca', 'Body; Jaw plates with screws; Handle with red grip; Clamp screw with T-handle; Washers and nut', '本体; ねじ止めジョープレート; 赤いグリップのハンドル; Tハンドル付き締め付けねじ; ワッシャーとナット', '钳身; 螺钉固定的钳口板; 红色握把手柄; 带 T 形手柄的夹紧螺杆; 垫圈与螺母'),
    },
    {
      id: 'thumb', cat: 'mech', type: 'part', w: 1600, h: 814, g: ['knurl', 'thread'], f: ['steel'],
      k: T('Tornillo moleteado', 'Thumb screw', 'つまみねじ', '手拧螺钉'),
      t: T('Tornillo moleteado de apriete manual', 'Knurled thumb screw', 'ローレット付きつまみねじ', '滚花手拧螺钉'),
      s: T('Cabeza con moleteado en diamante y rosca modelada', 'Diamond-knurled head and a modeled thread', 'ダイヤモンドローレットの頭部とねじ山', '菱形滚花头部与螺纹'),
      d: T('Pieza torneada: cabeza con moleteado en diamante, hombro, collarín con ranura, vástago liso y rosca modelada como geometría real.', 'A turned part: diamond-knurled head, shoulder, grooved collar, plain shank and a thread modeled as real geometry.', '旋削部品。ダイヤモンドローレットの頭部、肩、溝付きのつば、平滑な軸部、実形状でモデリングしたねじ部。', '车削件：菱形滚花头部、台肩、带槽凸缘、光杆以及按真实几何建模的螺纹。'),
      c: T('Cabeza moleteada; Hombro; Collarín con ranura; Vástago liso; Rosca', 'Knurled head; Shoulder; Grooved collar; Plain shank; Thread', 'ローレット頭部; 肩; 溝付きのつば; 平滑な軸部; ねじ部', '滚花头部; 台肩; 带槽凸缘; 光杆; 螺纹'),
    },
    {
      id: 'kitchen', cat: 'furn', type: 'exp', sw: false, w: 1600, h: 1060, g: ['explode'], f: ['white', 'wood', 'ss'],
      k: T('Módulo de cocina', 'Kitchen module', 'キッチンモジュール', '厨房模块'),
      t: T('Módulo de cocina en vista explosionada', 'Kitchen module, exploded view', 'キッチンモジュールの分解図', '厨房模块爆炸视图'),
      s: T('Cubierta con tarja, paneles curvos y carrusel de dos niveles', 'Countertop with sink, curved panels and a two-tier carousel', 'シンク付き天板、曲面パネル、2段の回転棚', '带水槽的台面、弧形面板与双层转盘'),
      d: T('Isla de cocina separada en sus piezas: llave y rejilla, cubierta con tarja, tabla de madera, paneles curvos y rectos, repisas, un carrusel giratorio de dos niveles con su eje y la base ovalada.', 'A kitchen island split into its parts: faucet and rack, countertop with sink, wooden board, curved and flat panels, shelves, a two-tier rotating carousel with its shaft, and the oval base.', '部品に分けたキッチンアイランド。水栓とラック、シンク付き天板、木製ボード、曲面・平面パネル、棚板、軸付きの2段回転棚、楕円形のベース。', '拆分成各零件的厨房岛台：水龙头与沥水架、带水槽的台面、木板、弧形与平面面板、搁板、带轴的双层旋转转盘以及椭圆形底座。'),
      m: T('Paneles unidos con herrajes; el carrusel gira sobre un eje vertical.', 'Panels joined with hardware; the carousel turns on a vertical shaft.', 'パネルは金具で接合し、回転棚は垂直軸で回る。', '面板以五金件连接；转盘绕竖直轴旋转。'),
      c: T('Llave y rejilla; Cubierta con tarja; Tabla de madera; Paneles curvos y rectos; Repisas; Carrusel de dos niveles con eje; Base ovalada', 'Faucet and rack; Countertop with sink; Wooden board; Curved and flat panels; Shelves; Two-tier carousel with shaft; Oval base', '水栓とラック; シンク付き天板; 木製ボード; 曲面・平面パネル; 棚板; 軸付き2段回転棚; 楕円形ベース', '水龙头与沥水架; 带水槽的台面; 木板; 弧形与平面面板; 搁板; 带轴的双层转盘; 椭圆形底座'),
    },
    {
      id: 'shelf', cat: 'furn', type: 'asm', w: 1600, h: 940, g: ['asm', 'glass', 'texture'], f: ['wood', 'glass'],
      k: T('Estantería', 'Shelving unit', 'シェルフ', '置物架'),
      t: T('Estantería con repisas de vidrio', 'Shelving unit with glass shelves', 'ガラス棚板のシェルフ', '玻璃隔板置物架'),
      s: T('Marco de postes y largueros, tres repisas y respaldo de madera', 'Post-and-rail frame, three shelves and a wooden back', '柱と横材のフレーム、3段の棚板、木製の背板', '立柱横梁框架、三层隔板与木背板'),
      d: T('Mueble de tres niveles: marco de postes cuadrados y largueros, repisas de vidrio con canto perimetral y dos paneles de respaldo con textura de madera.', 'A three-level unit: a frame of square posts and rails, glass shelves with an edge trim, and two back panels with a wood texture.', '3段の家具。角柱と横材のフレーム、縁取り付きのガラス棚板、木目テクスチャの背板2枚。', '三层家具：方柱与横梁组成的框架、带封边的玻璃隔板，以及两块木纹背板。'),
      c: T('Postes cuadrados; Largueros; Tres repisas de vidrio; Dos paneles de respaldo', 'Square posts; Rails; Three glass shelves; Two back panels', '角柱; 横材; ガラス棚板3枚; 背板2枚', '方柱; 横梁; 三块玻璃隔板; 两块背板'),
    },
    {
      id: 'swing', cat: 'furn', type: 'asm', w: 1600, h: 1027, g: ['asm', 'chain', 'texture'], f: ['wood', 'steel', 'rubber'],
      k: T('Columpio triple', 'Triple swing', '3連ブランコ', '三人秋千'),
      t: T('Columpio triple', 'Triple swing set', '3連ブランコ', '三人秋千架'),
      s: T('Postes curvos de madera, cadenas y asientos de banda', 'Curved wooden posts, chains and strap seats', '曲線の木製支柱、チェーン、ベルト座面', '弧形木柱、链条与吊带座椅'),
      d: T('Estructura de madera con postes de perfil curvo y abertura en arco, travesaño con seis pernos, cadenas de eslabones y tres asientos de banda sobre bases de acero.', 'A wooden structure with curved posts and an arched opening, a top beam with six bolts, link chains and three strap seats, on steel base plates.', 'アーチ状の開口がある曲線の木製支柱、6本のボルト付きの梁、リンクチェーン、3つのベルト座面を鋼製ベースに組んだ構造。', '木结构：带拱形开口的弧形立柱、装有六个螺栓的顶梁、链条和三个吊带座椅，立于钢制底座上。'),
      m: T('Cada asiento cuelga de dos cadenas y oscila como un péndulo.', 'Each seat hangs from two chains and swings like a pendulum.', '各座面は2本のチェーンで吊られ、振り子のように揺れる。', '每个座椅由两根链条悬挂，像单摆一样摆动。'),
      c: T('Dos postes de madera de perfil curvo; Travesaño superior; Seis pernos con tuerca; Cadenas de eslabones; Tres asientos de banda con herrajes; Bases de acero', 'Two curved wooden posts; Top beam; Six bolts with nuts; Link chains; Three strap seats with hardware; Steel base plates', '曲線の木製支柱2本; 上部の梁; ナット付きボルト6本; リンクチェーン; 金具付きベルト座面3つ; 鋼製ベース', '两根弧形木立柱; 顶梁; 六个带螺母的螺栓; 链条; 三个带五金件的吊带座椅; 钢制底座'),
    },
    {
      id: 'picnic', cat: 'furn', type: 'asm', w: 1600, h: 844, g: ['asm', 'perf', 'tube'], f: ['red', 'black'],
      k: T('Mesa de picnic', 'Picnic table', 'ピクニックテーブル', '野餐桌'),
      t: T('Mesa de picnic circular', 'Round picnic table', '円形ピクニックテーブル', '圆形野餐桌'),
      s: T('Cubierta y cuatro bancas de lámina perforada', 'Perforated-sheet top and four benches', '穴あき板の天板と4つのベンチ', '冲孔板桌面与四张长凳'),
      d: T('Mesa exterior con cubierta circular con orificio para sombrilla y cuatro bancas curvas, todas de lámina perforada con marco, sobre una estructura de tubo doblado.', 'An outdoor table with a round top with an umbrella hole and four curved benches, all in framed perforated sheet, on a bent-tube frame.', 'パラソル穴のある円形の天板と4つの曲線ベンチを枠付きの穴あき板で作り、曲げパイプのフレームに載せた屋外テーブル。', '户外桌：带遮阳伞孔的圆形桌面和四张弧形长凳，均为带边框的冲孔板，安装在弯管框架上。'),
      c: T('Cubierta circular con orificio para sombrilla; Cuatro bancas curvas; Lámina perforada con marco; Estructura de tubo doblado', 'Round top with umbrella hole; Four curved benches; Framed perforated sheet; Bent-tube frame', 'パラソル穴付きの円形天板; 曲線ベンチ4つ; 枠付き穴あき板; 曲げパイプのフレーム', '带遮阳伞孔的圆形桌面; 四张弧形长凳; 带边框的冲孔板; 弯管框架'),
    },
  ];

  // ---------- fichas en el visor de proyectos ----------
  const list = M.map((x, i) => Object.assign(x, { n: i + 1, code: 'B-' + pad(i + 1), pid: 'cl-' + x.id }));
  const join = (arrs, sep) => L4.map(i => arrs.map(a => a[i]).join(sep));
  // «a; b; c» en cada idioma → elementos de lista [es, en, ja, zh]
  const items = v => {
    const parts = v.map(s => s.split(';').map(x => x.trim()));
    return parts[0].map((_, j) => L4.map(i => (parts[i][j] != null ? parts[i][j] : parts[0][j])));
  };
  const SW = 'SolidWorks';
  P.register(list.map(x => ({
    id: x.pid, group: 'cadlib', ico: 'B' + pad(x.n), at: 'cad-lib',
    tab: x.k, title: x.t, sum: x.d,
    kind: L4.map(i => `${LIB[i]} <span>&gt;</span> <b>${CAT[x.cat][i]}</b>`),
    chips: [{ s: 'plain', t: x.code }, TYPE[x.type]].concat(x.sw === false ? [] : [SW]),
    links: [{ k: 'img', href: `assets/img/cad/${x.id}.webp`, t: UI.full }],
    media: { img: [`cad/${x.id}.webp`, x.w, x.h, '', x.t], cap: x.s },
    spec: [
      [LBL.code, x.code], [LBL.type, TYPE[x.type]], [LBL.cat, CAT[x.cat]],
      ...(x.sw === false ? [] : [[LBL.sw, SW]]),
      ...(x.m ? [[LBL.mech, x.m]] : []),
      [LBL.fin, join(x.f.map(k => FIN[k]), ' · ')],
    ],
    secs: [
      { h: LBL.comp, ul: items(x.c) },
      { h: LBL.model, ul: x.g.map(k => FEAT[k]) },
    ],
    tags: (x.sw === false ? [] : [SW]).concat([UI.model3d, TYPE[x.type], CAT[x.cat]]),
    rel: list.filter(o => o.cat === x.cat && o !== x).slice(0, 3).map(o => o.pid),
  })));

  // ---------- cuadrícula con filtros y «Ver más» ----------
  const grid = root.querySelector('.cl-grid'), chips = root.querySelector('.cl-filter');
  const more = root.querySelector('.cl-more'), count = root.querySelector('.cl-count');
  const head = document.getElementById('cad-lib') || root;
  let cat = 'all', open = false, lim = 0;

  const cardHTML = x => `<li class="cl-item" data-cat="${x.cat}"><button class="cl-card" type="button" data-project="${x.pid}">` +
    `<span class="cl-fig"><img src="assets/img/cad/${x.id}-t.webp" width="720" height="450" loading="lazy" decoding="async" alt=""><span class="cl-go" aria-hidden="true"><svg><use href="#i-tab"/></svg>${esc(say(UI.open))}</span></span>` +
    `<span class="cl-meta"><span class="cl-no">${x.code}</span><span class="cl-cat">${esc(say(CAT[x.cat]))}</span></span>` +
    `<span class="cl-t">${esc(say(x.k))}</span><span class="cl-s">${esc(say(x.s))}</span></button></li>`;
  const chipHTML = c => {
    const n = c === 'all' ? list.length : list.filter(x => x.cat === c).length;
    const full = c === 'all' ? '' : ` title="${esc(say(CAT[c]))}"`;
    return `<button class="cl-chip" type="button" data-cat="${c}" aria-pressed="${c === cat}"${full}>${esc(say(c === 'all' ? UI.all : SHORT[c]))}<i>${n}</i></button>`;
  };
  const cols = () => { const t = getComputedStyle(grid).gridTemplateColumns; return t && t !== 'none' ? t.split(' ').filter(Boolean).length : 1; };

  // Se ven dos filas (al menos cuatro modelos); «Ver más» muestra todos los de la categoría elegida
  function apply(reveal) {
    lim = Math.max(6, cols() * 2);
    const all = [...grid.children], match = all.filter(li => cat === 'all' || li.dataset.cat === cat);
    let k = 0;
    all.forEach(li => { li.hidden = true; });
    match.forEach((li, i) => {
      li.hidden = !(open || i < lim);
      if (reveal && !li.hidden && i >= lim && !reduce) { li.classList.add('is-new'); li.style.setProperty('--d', (k++ * 45) + 'ms'); }
    });
    const capped = match.length > lim;
    more.hidden = !capped;
    more.setAttribute('aria-expanded', String(open && capped));
    more.classList.toggle('is-open', open && capped);
    more.querySelector('span').textContent = open ? say(UI.less) : fill(UI.more, { n: match.length - lim });
    count.textContent = fill(UI.count, { n: match.filter(li => !li.hidden).length, t: match.length });
  }
  function render() {
    chips.setAttribute('aria-label', say(UI.filter));
    chips.innerHTML = ['all', ...Object.keys(CAT)].map(chipHTML).join('');
    grid.innerHTML = list.map(cardHTML).join('');
    apply();
  }

  chips.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b || b.dataset.cat === cat) return;
    cat = b.dataset.cat; open = false;
    chips.querySelectorAll('[data-cat]').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
    apply();
  });
  more.addEventListener('click', () => {
    open = !open;
    apply(open);
    // al contraer, si el inicio de la biblioteca quedó arriba de la pantalla se vuelve a él
    if (!open && head.getBoundingClientRect().top < 0 && window.site && window.site.scrollTo) window.site.scrollTo(head);
  });
  grid.addEventListener('animationend', e => { if (e.target.classList) e.target.classList.remove('is-new'); });
  // el número de columnas cambia con el ancho y la pestaña oculta no se puede medir: se recalcula al verla
  let raf = 0;
  const recheck = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (Math.max(6, cols() * 2) !== lim) apply(); }); };
  addEventListener('resize', recheck);
  document.addEventListener('pagechange', recheck);
  document.addEventListener('langchange', render);
  render();
})();
