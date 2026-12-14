"""Rota /era6: banco de samples da mesa granular e gravação das sessões.

Plano em `Jacão Ambients/era6/PLANO-era6.md`. O banco é montado offline por
`era6/_ferramentas/preparar_banco.py`; aqui só se lê o banco.json e se grava a saída.
Os wavs do banco são servidos pelo /api/mix/file (a raiz JACAO já é permitida lá).

  GET  /api/era6/banco            itens do banco (sem os marcados como apito; ?todos=1 inclui)
  POST /api/era6/salvar           multipart {audio: wav, sessao: json, nome, capa?: png, cicatriz?: png}
                                  → era6/<nome>-v<k>-<Mm SSs>.wav (+ .capa.png, .cicatriz.png)
  GET  /api/era6/sessoes          sessões gravadas, mais recente primeiro
  GET  /api/era6/presets          presets salvos da mesa (os de fábrica moram no front)
  POST /api/era6/presets          {nome, ...estado} — mesmo nome sobrescreve
  DELETE /api/era6/presets/<nome>
"""
import json, os, random, re, shutil, time, uuid

from flask import Blueprint, jsonify, request

bp = Blueprint('era6', __name__)

JACAO = os.environ.get('JACAO_AMBIENTS_DIR', r'Z:\jaques.dsgn\sfx_music\Jacão Ambients')
ERA6 = os.path.join(JACAO, 'era6')
BANCO_JSON = os.path.join(ERA6, '_banco', 'banco.json')
PRESETS_JSON = os.path.join(ERA6, '_presets.json')
RECEITAS_DIR = os.path.join(ERA6, '_receitas')
ROLLO_PROJETOS_DIR = os.environ.get('ROLLO_PROJETOS_DIR', r'Z:\Cursor\rollo\packages\ui\dados\projetos')
_AUDIO_EXT = ('.wav', '.mp3', '.ogg', '.flac', '.m4a', '.webm')

_cache = {'mtime': None, 'itens': []}


def _banco():
    if not os.path.exists(BANCO_JSON):
        return []
    m = os.path.getmtime(BANCO_JSON)
    if _cache['mtime'] != m:
        with open(BANCO_JSON, encoding='utf-8') as f:
            _cache['itens'] = json.load(f).get('itens', [])
        _cache['mtime'] = m
    return _cache['itens']


@bp.route('/api/era6/banco', methods=['GET'])
def era6_banco():
    todos = request.args.get('todos') == '1'
    itens = [i for i in _banco() if todos or not i.get('apito')]
    return jsonify({'itens': itens, 'total': len(_banco()), 'existe': os.path.exists(BANCO_JSON)})


def _slug(s):
    return re.sub(r'[^\w\-]+', '-', (s or 'sessao').lower(), flags=re.UNICODE).strip('-')[:60] or 'sessao'


@bp.route('/api/era6/salvar', methods=['POST'])
def era6_salvar():
    audio = request.files.get('audio')
    if not audio:
        return jsonify({'error': 'sem audio'}), 400
    # a sessão vem como arquivo: campo de texto passa de 500 KB numa take longa e o
    # Werkzeug 3.1 recusa com 413 (max_form_memory_size). Texto fica aceito pra take antiga
    arq = request.files.get('sessao')
    sessao = json.loads(arq.read().decode('utf-8') if arq else (request.form.get('sessao') or '{}'))
    nome = _slug(request.form.get('nome'))
    dur = float(request.form.get('dur_s') or sessao.get('dur_s') or 0)
    os.makedirs(ERA6, exist_ok=True)
    # versão k = próxima livre pra esse nome (convenção da casa: <nome>-v<k>-<Mm SSs>.wav)
    ks = [int(m.group(1)) for f in os.listdir(ERA6) if (m := re.match(rf'{re.escape(nome)}-v(\d+)-', f))]
    k = max(ks, default=0) + 1
    base = f'{nome}-v{k}-{int(dur // 60)}m {int(dur % 60):02d}s'
    wav = os.path.join(ERA6, base + '.wav')
    audio.save(wav)
    # a partitura pintada (PLANO-visual-era6.md) mora ao lado do áudio
    for campo in ('capa', 'cicatriz'):
        f = request.files.get(campo)
        if f:
            f.save(os.path.join(ERA6, f'{base}.{campo}.png'))
    # fontes.json: licença de cada sample usado, pra checar antes de lançar
    banco = {i['id']: i for i in _banco()}
    fontes = [{'id': s, 'licenca': banco.get(s, {}).get('licenca', '?'), 'origem': banco.get(s, {}).get('origem')}
              for s in sorted(set(sessao.get('samples', [])))]
    sessao['fontes'] = fontes
    with open(os.path.join(ERA6, base + '.json'), 'w', encoding='utf-8') as f:
        json.dump(sessao, f, ensure_ascii=False, indent=1)
    return jsonify({'ok': True, 'wav': wav, 'nome': base,
                    'avisos': [f['id'] for f in fontes if f['licenca'].startswith('⚠')]})


@bp.route('/api/era6/sessoes', methods=['GET'])
def era6_sessoes():
    if not os.path.isdir(ERA6):
        return jsonify({'sessoes': []})
    wavs = [f for f in os.listdir(ERA6) if f.endswith('.wav')]
    wavs.sort(key=lambda f: os.path.getmtime(os.path.join(ERA6, f)), reverse=True)
    return jsonify({'sessoes': [{'nome': f[:-4], 'caminho': os.path.join(ERA6, f),
                                 'tem_json': os.path.exists(os.path.join(ERA6, f[:-4] + '.json'))} for f in wavs]})


def _presets():
    if not os.path.exists(PRESETS_JSON):
        return {}
    with open(PRESETS_JSON, encoding='utf-8') as f:
        return json.load(f)


def _grava_presets(doc):
    os.makedirs(ERA6, exist_ok=True)
    tmp = PRESETS_JSON + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    os.replace(tmp, PRESETS_JSON)


@bp.route('/api/era6/presets', methods=['GET'])
def era6_presets():
    return jsonify({'presets': list(_presets().values())})


@bp.route('/api/era6/presets', methods=['POST'])
def era6_preset_salvar():
    p = request.get_json(force=True) or {}
    nome = (p.get('nome') or '').strip()
    if not nome:
        return jsonify({'error': 'preset sem nome'}), 400
    p.pop('fabrica', None)
    doc = _presets()
    doc[nome] = p
    _grava_presets(doc)
    return jsonify({'ok': True, 'nome': nome})


@bp.route('/api/era6/presets/<path:nome>', methods=['DELETE'])
def era6_preset_apagar(nome):
    doc = _presets()
    if doc.pop(nome, None) is None:
        return jsonify({'error': 'preset não existe'}), 404
    _grava_presets(doc)
    return jsonify({'ok': True})


def _escreve_json(destino, doc):
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = destino + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    os.replace(tmp, destino)


def _garantir_em_jacao(caminho, nome_hint):
    """Se o WAV veio de backend/assets, copia para era6/_fabrica para o jaques-os servir sem 403."""
    abs_cam = os.path.abspath(caminho)
    abs_jacao = os.path.abspath(JACAO)
    if abs_cam.lower().startswith(abs_jacao.lower() + os.sep):
        return caminho
    fab_dir = os.path.join(ERA6, '_fabrica')
    os.makedirs(fab_dir, exist_ok=True)
    ext = os.path.splitext(abs_cam)[1] or '.wav'
    dest = os.path.join(fab_dir, f'{_slug(nome_hint)}{ext}')
    if not os.path.exists(dest) or os.path.getsize(dest) != os.path.getsize(abs_cam):
        shutil.copy2(abs_cam, dest)
    return dest


@bp.route('/api/era6/fontes', methods=['GET'])
def era6_fontes():
    """Lista samples disponíveis para entrar na esteira (raw_records + banco era6)."""
    fontes = []
    raw_dir = os.path.join(JACAO, 'raw_records')
    if os.path.isdir(raw_dir):
        arqs = [f for f in os.listdir(raw_dir) if f.lower().endswith(_AUDIO_EXT)]
        arqs.sort(key=lambda f: os.path.getmtime(os.path.join(raw_dir, f)), reverse=True)
        for f in arqs[:30]:
            fontes.append({
                'id': f'raw/{f}',
                'nome': os.path.splitext(f)[0],
                'origem': 'raw_records',
                'caminho': os.path.join(raw_dir, f),
                'dur_s': None,
                'nota': None,
                'centroide_hz': None,
            })
    for it in _banco():
        if it.get('apito'):
            continue
        cam = it.get('caminho')
        if not cam or not os.path.exists(cam):
            continue
        fontes.append({
            'id': it.get('id'),
            'nome': it.get('id', '').split('/')[-1],
            'origem': it.get('fonte') or 'banco',
            'caminho': cam,
            'dur_s': it.get('dur_s'),
            'nota': it.get('nota'),
            'centroide_hz': it.get('centroide_hz'),
            'tipo': it.get('tipo'),
        })
    return jsonify({'fontes': fontes[:120]})


def _escolher_candidatos_banco(medidas=None):
    validos = [
        i for i in _banco()
        if not i.get('apito')
        and not str(i.get('licenca', '')).startswith('⚠')
        and i.get('caminho') and os.path.exists(i['caminho'])
    ]
    graves = [i for i in validos if (i.get('centroide_hz') or 999) < 600]
    medios = [i for i in validos if 600 <= (i.get('centroide_hz') or 0) <= 2400]
    agudos = [i for i in validos if (i.get('centroide_hz') or 0) > 2400 or i.get('tipo') in ('acento', 'ruido', 'transiente')]

    # Embaralha a cada chamada para nunca repetir os mesmos samples
    random.shuffle(graves)
    random.shuffle(medios)
    random.shuffle(agudos)

    # Contraste espectral: se a fonte é muito grave, prioriza mais médios/ar; se é aguda, prioriza graves
    centroide = float((medidas or {}).get('centroide_hz') or 900)
    if centroide < 500:
        return graves[:4], medios[:8], agudos[:6]
    if centroide > 1800:
        return graves[:8], medios[:6], agudos[:4]
    return graves[:6], medios[:6], agudos[:6]


def _montar_com_ia(medidas, candidatos, nome_base):
    """Tenta montar a receita via ai_provider; retorna None se não houver chave ou falhar."""
    try:
        from ai_provider import generate_reply, resolve_key
        cfg_path = os.path.join(os.path.dirname(__file__), 'bot_config.json')
        ai_cfg = {}
        if os.path.exists(cfg_path):
            with open(cfg_path, encoding='utf-8') as f:
                ai_cfg = json.load(f).get('ai') or {}
        if not resolve_key(ai_cfg):
            return None
        resumo_cand = [
            {
                'id': c['id'],
                'centroide_hz': c.get('centroide_hz'),
                'nota': c.get('nota'),
                'tipo': c.get('tipo'),
                'dur_s': c.get('dur_s'),
            }
            for c in candidatos
        ]
        prompt = (
            'Você é um produtor de ambient music (estilo Sonmi451 / Brian Eno). '
            'Analise as medidas do sample esticado e escolha 3 ou 4 texturas complementares do banco.\n'
            f'Medidas do sample principal ({nome_base}): {json.dumps(medidas, ensure_ascii=False)}\n'
            f'Candidatos do banco: {json.dumps(resumo_cand, ensure_ascii=False)}\n'
            'Responda APENAS JSON válido (sem markdown) no formato:\n'
            '{"nome_faixa":"slug-curto","mestre":{"escuro":2200,"wow":0.18,"chiado":-58,"sala":0.42},'
            '"camadas":[{"id":"...","tipo":"drone|textura|acento","ganho":0.6,"pan":-0.15}]}'
        )
        ai_cfg_local = {
            **ai_cfg,
            'system_prompt': 'Responda apenas JSON válido e curto, sem explicações.',
            'max_reply_chars': 900,
        }
        raw = generate_reply(ai_cfg_local, prompt).strip()
        m = re.search(r'\{.*\}', raw, re.DOTALL)
        if not m:
            return None
        return json.loads(m.group(0))
    except Exception:
        return None


@bp.route('/api/era6/montar-de-fabrica', methods=['POST'])
def era6_montar_de_fabrica():
    """Analisa o output da /fabrica (DSP + IA) e monta receita pra /era6 e pro editor."""
    from dsp.medidas import triar

    body = request.get_json(silent=True) or {}
    path = (body.get('path') or '').strip()
    if not path:
        return jsonify({'error': 'informe path'}), 400
    if not os.path.exists(path):
        return jsonify({'error': f'arquivo não encontrado: {path}'}), 404

    try:
        medidas = triar(path)
    except Exception as e:
        return jsonify({'error': f'falha ao medir áudio: {e}'}), 500

    nome_base = _slug(body.get('nome') or os.path.splitext(os.path.basename(path))[0])
    graves, medios, agudos = _escolher_candidatos_banco(medidas)
    candidatos = graves + medios + agudos
    por_id = {c['id']: c for c in candidatos}

    ia_res = _montar_com_ia(medidas, candidatos, nome_base) if body.get('usar_ia', True) else None
    fonte_ia = False

    camadas_extra = []
    if ia_res and isinstance(ia_res.get('camadas'), list):
        mel_extras = 0
        for c in ia_res['camadas'][:4]:
            cid = c.get('id')
            if cid in por_id:
                it = por_id[cid]
                tipo_c = c.get('tipo') if c.get('tipo') in ('textura', 'melodia') else 'textura'
                if tipo_c == 'melodia':
                    if mel_extras >= 1:  # camada 0 já é melodia → máximo 2 melodias no total
                        tipo_c = 'textura'
                    else:
                        mel_extras += 1
                camadas_extra.append({
                    'sample': cid,
                    'caminho': it['caminho'],
                    'nome': cid.split('/')[-1],
                    'tipo': tipo_c,
                    'ganho': float(c.get('ganho', round(random.uniform(0.45, 0.75), 2))),
                    'pan': float(c.get('pan', round(random.uniform(-0.35, 0.35), 2))),
                    'dur_s': it.get('dur_s') or 180,
                })
        if camadas_extra:
            fonte_ia = True

    if not camadas_extra:
        # Fallback generativo: 3 texturas complementares (camada 0 da fábrica já é a 1ª melodia)
        pool_m = medios[:2] if len(medios) >= 2 else medios
        escolhas = [
            (graves[0] if graves else None, 'textura', round(random.uniform(0.62, 0.80), 2), round(random.uniform(-0.10, 0.10), 2)),
            (pool_m[0] if len(pool_m) > 0 else None, 'textura', round(random.uniform(0.48, 0.68), 2), round(random.uniform(-0.32, -0.08), 2)),
            (agudos[0] if agudos else (pool_m[1] if len(pool_m) > 1 else None), 'textura', round(random.uniform(0.38, 0.58), 2), round(random.uniform(0.08, 0.32), 2)),
        ]
        for it, tipo, ganho, pan in escolhas:
            if not it:
                continue
            camadas_extra.append({
                'sample': it['id'],
                'caminho': it['caminho'],
                'nome': it['id'].split('/')[-1],
                'tipo': tipo,
                'ganho': ganho,
                'pan': pan,
                'dur_s': it.get('dur_s') or 180,
            })

    mestre_ia = (ia_res or {}).get('mestre') or {}
    mestre = {
        'escuro': float(mestre_ia.get('escuro', round(random.uniform(1600, 2800)))),
        'wow': float(mestre_ia.get('wow', round(random.uniform(0.12, 0.28), 2))),
        'chiado': float(mestre_ia.get('chiado', round(random.uniform(-64, -52)))),
        'sala': float(mestre_ia.get('sala', round(random.uniform(0.35, 0.62), 2))),
    }
    nome_faixa = _slug((ia_res or {}).get('nome_faixa') or f'{nome_base}-era6')
    rid = f'{nome_faixa}-{int(time.time())}'
    path_jacao = _garantir_em_jacao(path, f'{nome_base}-{os.path.splitext(os.path.basename(path))[0]}')

    def _derivas_iniciais():
        pool = random.sample(['pos', 'spray', 'tam', 'dens', 'lp', 'rev', 'pan', 'centro'], 3)
        return {p: {'ligada': True, 'quanto': round(random.uniform(0.22, 0.45), 2)} for p in pool}

    camadas = [{
        'sample': f'path:{path_jacao}',
        'caminho': path_jacao,
        'nome': f'{nome_base} (fábrica PS)',
        'tipo': 'melodia',
        'ganho': 0.88,
        'pan': 0.0,
        'dur_s': float(medidas.get('duracao_s') or 240),
        'params': {'lp': 1600, 'tam': 420, 'dens': 6, 'notas': 7, 'salto': 0.35, 'notaDur': 4.5, 'ataque': 0.8},
        'derivas': _derivas_iniciais(),
    }] + [{**c, 'derivas': _derivas_iniciais()} for c in camadas_extra]

    receita = {
        'id': rid,
        'nome': nome_faixa,
        'criado_em': time.strftime('%Y-%m-%dT%H:%M:%S'),
        'fonte_ia': fonte_ia,
        'path_fabrica': path,
        'medidas': medidas,
        'mestre': mestre,
        'camadas': camadas,
    }
    _escreve_json(os.path.join(RECEITAS_DIR, f'{rid}.json'), receita)

    return jsonify({
        'ok': True,
        'id': rid,
        'fonte_ia': fonte_ia,
        'medidas': medidas,
        'receita': receita,
        'url_era6': f'/era6?receita={rid}',
    })


@bp.route('/api/era6/receita/<receita_id>', methods=['GET'])
def era6_receita_ler(receita_id):
    rid = _slug(receita_id)
    arq = os.path.join(RECEITAS_DIR, f'{rid}.json')
    if not os.path.exists(arq):
        return jsonify({'error': 'receita não encontrada'}), 404
    with open(arq, encoding='utf-8') as f:
        return jsonify(json.load(f))


def _trilha_de_bateria(idx, c, caminho, golpes, lp_hz, dur_total):
    """Percussão no editor: o one-shot no modo 'nota', com um clip de 8 compassos que se repete."""
    tid, cid = f't{idx + 1}', f'c{idx + 1}'
    nome = c.get('nome') or f'camada {idx + 1}'
    ciclo = float(c.get('ciclo_s') or 8.0)
    midi = 60 + int(c.get('pitch') or 0)
    envio = max(0.0, min(1.0, float(c.get('envio', 1))))
    trilha = {
        'id': tid,
        'nome': nome,
        'instrumento': {'caminho': caminho, 'nome': os.path.splitext(os.path.basename(caminho))[0],
                        'raiz': 60, 'modo': 'nota', 'dur': float(c.get('dur_s') or 1)},
        'ganho': round(float(c.get('ganho', 0.7)), 2),
        'pan': round(float(c.get('pan', 0.0)), 2),
        'mudo': False,
        'solo': False,
        'efeitos': [
            {'id': f'e{idx + 1}1', 'tipo': 'filtro', 'ligado': True, 'p1': max(0.12, min(0.95, round((lp_hz - 300.0) / 9700.0, 2))), 'p2': 0.12},
            {'id': f'e{idx + 1}2', 'tipo': 'reverb', 'ligado': envio > 0, 'p1': round(0.35 * envio, 2), 'p2': 0.35},
        ],
        'instancias': [{'id': f'i{idx + 1}', 'clip': cid, 'ini': 0, 'dur': dur_total, 'desloc': 0}],
    }
    clip = {'id': cid, 'nome': nome, 'dur': round(ciclo, 4), 'notas': [
        {'id': f'n{idx + 1}-{k}', 't': round(float(g['t']), 4), 'midi': midi,
         'dur': round(float(g['dur']), 4), 'vel': round(float(g['vel']), 2)}
        for k, g in enumerate(golpes)]}
    return trilha, clip


@bp.route('/api/era6/exportar-editor', methods=['POST'])
def era6_exportar_editor():
    """Monta projeto em layers no formato @rollo/ui dentro do editor Música do jaques-os."""
    body = request.get_json(silent=True) or {}
    rid = body.get('receita_id')
    receita = body.get('receita')
    if not receita and rid:
        arq = os.path.join(RECEITAS_DIR, f'{_slug(rid)}.json')
        if os.path.exists(arq):
            with open(arq, encoding='utf-8') as f:
                receita = json.load(f)

    camadas = body.get('camadas') or (receita or {}).get('camadas') or []
    if not camadas:
        return jsonify({'error': 'nenhuma camada para exportar'}), 400

    slug = _slug(body.get('nome') or (receita or {}).get('nome') or f'era6-{uuid.uuid4().hex[:6]}')
    dur_total = 300
    trilhas = []
    clips = {}

    for idx, c in enumerate(camadas):
        caminho = c.get('caminho')
        if not caminho:
            continue
        if os.path.exists(caminho):
            caminho = _garantir_em_jacao(caminho, f'{slug}-layer{idx + 1}')
        tid = f't{idx + 1}'
        cid = f'c{idx + 1}'
        dur_arq = float(c.get('dur_s') or 240)
        ini = 0 if idx == 0 else min(60, idx * 15)
        dur = min(dur_total - ini, max(120, int(dur_arq)))
        tipo = c.get('tipo') or 'textura'
        # Traduz LP (Hz) e rev (0..1) da mesa /era6 para p1 do filtro/reverb no Rollo
        lp_hz = float(c.get('lp') or (1600 if tipo == 'melodia' else 2200))
        filtro_p1 = max(0.12, min(0.95, round((lp_hz - 300.0) / 9700.0, 2)))
        rev_p1 = max(0.15, min(0.90, round(float(c.get('rev') if c.get('rev') is not None else 0.52), 2)))
        golpes = c.get('golpes') if tipo == 'percussao' else None
        if golpes is not None:
            trilha, clip = _trilha_de_bateria(idx, c, caminho, golpes, lp_hz, dur_total)
            trilhas.append(trilha)
            clips[clip['id']] = clip
            continue
        efeitos = [
            {'id': f'e{idx + 1}1', 'tipo': 'filtro', 'ligado': True, 'p1': filtro_p1, 'p2': 0.12},
            {'id': f'e{idx + 1}2', 'tipo': 'reverb', 'ligado': True, 'p1': rev_p1, 'p2': 0.60},
        ]
        trilhas.append({
            'id': tid,
            'nome': c.get('nome') or f'camada {idx + 1}',
            'instrumento': {
                'caminho': caminho,
                'nome': os.path.splitext(os.path.basename(caminho))[0],
                'raiz': 60,
                'modo': 'audio',
                'dur': dur_total,
            },
            'ganho': round(float(c.get('ganho', 0.7)), 2),
            'pan': round(float(c.get('pan', 0.0)), 2),
            'mudo': False,
            'solo': False,
            'efeitos': efeitos,
            'instancias': [{
                'id': f'i{idx + 1}',
                'clip': cid,
                'ini': ini,
                'dur': dur,
                'desloc': 0,
                'fadeIn': 12 if idx == 0 else 20,
                'fadeOut': 18 if idx == 0 else 28,
                'ganho': 1,
                'laco': dur_arq < dur,
            }],
            'automacao': [
                {'t': ini, 'v': 0.45 if idx > 0 else 0.75},
                {'t': ini + dur // 2, 'v': 0.88},
                {'t': ini + dur, 'v': 0.40},
            ],
        })
        # Converte frase da grade /era6 para notas do Rollo se existir
        notas_rollo = []
        frase = c.get('frase') or []
        if isinstance(frase, list) and frase:
            escalas = [
                [0, 2, 4, 7, 9],
                [0, 2, 3, 7, 9],
                [0, 2, 3, 5, 7, 8, 10],
                [0, 2, 4, 5, 7, 9, 11],
                [0, 2, 3, 5, 7, 9, 10],
                [0, 2, 4, 6, 7, 9, 11],
            ]
            raiz = int(c.get('raiz') or 0)
            semis = escalas[int(c.get('escala') or 0) % len(escalas)]
            passo_s = 60.0 / max(20.0, float(c.get('bpm') or 60.0)) / 2.0
            for nf in frase:
                g = int(nf.get('grau', 0))
                semi = semis[g % len(semis)] + 12 * (g // len(semis))
                notas_rollo.append({
                    't': round(float(nf.get('passo', 0)) * passo_s, 3),
                    'midi': 60 + raiz + semi,
                    'dur': round(max(0.25, float(nf.get('len', 1)) * passo_s), 3),
                    'vel': 0.85,
                })
        clips[cid] = {
            'id': cid,
            'nome': c.get('nome') or f'camada {idx + 1}',
            'dur': dur,
            'notas': notas_rollo,
        }

    if not trilhas:
        return jsonify({'error': 'nenhuma camada com caminho válido'}), 400

    doc = {
        'salvoEm': int(time.time() * 1000),
        'projeto': {
            # com bateria o projeto leva o andamento do kit, pra grade do editor cair nos golpes
            'bpm': next((round(float(c['bpm'])) for c in camadas if c.get('golpes') is not None), 60),
            'trilhas': trilhas,
            'clips': clips,
        },
    }
    destino = os.path.join(ROLLO_PROJETOS_DIR, f'{slug}.json')
    _escreve_json(destino, doc)
    return jsonify({'ok': True, 'slug': slug, 'arquivo': destino, 'trilhas': len(trilhas)})
