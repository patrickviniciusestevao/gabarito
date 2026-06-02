# Documentação Técnica: API de Integração com MinIO Storage

Este documento descreve o objetivo, a arquitetura, as tecnologias, a estrutura do projeto e os endpoints da API desenvolvida para realizar a integração e testes com o serviço de Object Storage **MinIO** hospedado em uma VPS.

---

## 🎯 1. Objetivo do Projeto

O objetivo principal desta API é servir como um **Gateway Intermediário Seguro** entre as aplicações clientes (frontend/mobile) e o servidor de armazenamento de objetos **MinIO**. 

Desta forma, evitamos expor credenciais administrativas sensíveis do MinIO (`Access Key` e `Secret Key`) no lado do cliente. O backend gerencia a autenticação com o MinIO de forma interna e segura, disponibilizando endpoints para:
1. **Verificação de Saúde (Health Check)** da conexão com o Storage.
2. **Upload Controlador**: Recebe arquivos do cliente de forma temporária, envia ao MinIO organizando-os em pastas estruturadas (ex: `originais/`) e limpa o armazenamento temporário local.
3. **Listagem de Objetos**: Permite auditar e consultar metadados dos arquivos armazenados.
4. **Links Temporários Seguros (Presigned URLs)**: Gera URLs de acesso direto com expiração parametrizada para visualização rápida no frontend.
5. **Streaming de Downloads**: Transmite o arquivo binário por meio de streams do NodeJS, mantendo a privacidade do bucket e exibindo o conteúdo diretamente no navegador.

---

## 🛠️ 2. Stack Tecnológica

O projeto foi construído utilizando as seguintes ferramentas do ecossistema JavaScript:

| Tecnologia | Descrição | Motivo de Escolha |
| :--- | :--- | :--- |
| **Node.js** (v18+) | Runtime JavaScript | Escalável, assíncrono e baseado em Event Loop, ideal para I/O de arquivos. |
| **ES Modules** (`import/export`) | Sintaxe moderna de JavaScript | Organização de código limpa e padrão atual do ecossistema Node.js. |
| **Express** | Framework Web minimalista | Criação ágil de rotas HTTP com baixo overhead de processamento. |
| **MinIO NodeJS SDK** | Biblioteca oficial do MinIO | Integração robusta com suporte nativo às APIs compatíveis com S3 (Amazon Simple Storage Service). |
| **Multer** | Middleware para processamento de `multipart/form-data` | Permite capturar e salvar os arquivos temporariamente no sistema de arquivos para upload. |
| **Dotenv** | Gerenciador de variáveis de ambiente | Segurança e facilidade para alterar chaves de acesso e configurações de buckets entre ambientes (Dev, Staging, Prod). |
| **CORS** | Middleware de segurança | Habilita requirições originadas de múltiplos domínios (por exemplo, de aplicações frontend React/Vue). |

---

## 📁 3. Estrutura de Pastas (Arquitetura)

O projeto segue um padrão arquitetural em camadas bem definido, facilitando a manutenção e a escalabilidade:

```text
teste-minio-node/
├── .env                  # Variáveis de ambiente locais (credenciais de VPS, chaves e portas)
├── .env.example          # Modelo das variáveis de ambiente necessárias
├── package.json          # Script de inicialização e dependências
├── README.md             # Documentação básica para início rápido
└── src/
    ├── server.js         # Inicialização do Express, Middlewares globais e definição de portas
    ├── config/
    │   └── minioClient.js# Inicialização e configuração do cliente MinIO SDK
    ├── routes/
    │   └── minioRoutes.js# Roteamento e mapeamento dos verbos HTTP para seus controladores
    ├── controllers/
    │   └── minioController.js # Lógica de negócio, integração com MinIO e gerenciamento de arquivos
    └── uploads/          # Diretório temporário utilizado pelo Multer durante o upload (autogerado)
```

### Arquivos Principais do Fluxo:
* **Ponto de Entrada**: [server.js](file:///c:/Users/07370438651/Desktop/QUni/teste-minio-node/src/server.js) — Define a porta da aplicação, aplica CORS, ativa o parse de JSON e delega as rotas para os submódulos.
* **Configuração de Cliente**: [minioClient.js](file:///c:/Users/07370438651/Desktop/QUni/teste-minio-node/src/config/minioClient.js) — Conecta-se à VPS usando as chaves ambientadas.
* **Definição de Rotas**: [minioRoutes.js](file:///c:/Users/07370438651/Desktop/QUni/teste-minio-node/src/routes/minioRoutes.js) — Agrupa os endpoints sous o prefixo `/minio`.
* **Controladores**: [minioController.js](file:///c:/Users/07370438651/Desktop/QUni/teste-minio-node/src/controllers/minioController.js) — Concentra a lógica de streaming, gerenciamento de erros do SDK e manipulação local com o módulo `fs`.

---

## ⚙️ 4. Fluxos de Funcionamento (Diagramas)

### Fluxo de Upload de Imagem (`POST /minio/upload`)
O upload de imagens segue uma política de "Zero Acúmulo de Arquivos" no servidor backend, apagando o arquivo local assim que o envio ao MinIO é concluído:

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (Insomnia/Frontend)
    participant API as API Express (Multer)
    participant FS as Servidor Local (uploads/)
    participant MinIO as Servidor MinIO (VPS)

    Cliente->>API: POST /minio/upload (imagem em multipart/form-data)
    API->>FS: Grava arquivo de forma temporária
    API->>API: Renomeia arquivo (timestamp + nome_original)
    API->>MinIO: Envia arquivo via fPutObject() para bucket
    MinIO-->>API: Confirmação de upload com sucesso
    API->>FS: Exclui arquivo local temporário (fs.unlinkSync)
    API-->>Cliente: Retorna JSON (status: ok, bucket, objectName)
```

---

### Fluxo de Download e Streaming (`GET /minio/download`)
Para arquivos que não devem ser expostos via link público, a API atua como um canal direto de stream binário:

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (Navegador/Insomnia)
    participant API as API Express
    participant MinIO as Servidor MinIO (VPS)

    Cliente->>API: GET /minio/download?objectName=originais/foto.png
    API->>MinIO: Verifica se objeto existe (statObject)
    alt Objeto Existe
        MinIO-->>API: Retorna metadados do objeto
        API->>API: Define headers HTTP (Content-Disposition: inline)
        API->>MinIO: Solicita fluxo de dados (getObject)
        MinIO-->>API: Envia DataStream binário
        API->>Cliente: Canaliza Stream de dados ao cliente (pipe)
    else Objeto Não Existe
        MinIO-->>API: Retorna erro 404
        API-->>Cliente: Retorna JSON (erro: Arquivo não encontrado)
    end
```

---

## 📡 5. Catálogo Detalhado de Endpoints

### 1. Health Check do Servidor
Verifica se a API backend está online e respondendo adequadamente.
* **Método**: `GET`
* **Rota**: `/`
* **Resposta de Sucesso (200 OK)**:
```json
{
  "status": "ok",
  "message": "API de teste MinIO em execução"
}
```

---

### 2. Verificar Status do Storage (MinIO)
Verifica se a conexão com o MinIO está funcional e se o Bucket configurado no `.env` (ex: `gabaritos`) está visível na VPS.
* **Método**: `GET`
* **Rota**: `/minio/status`
* **Resposta de Sucesso (200 OK)**:
```json
{
  "status": "ok",
  "bucket": "gabaritos",
  "exists": true
}
```
* **Resposta de Erro (404 Not Found ou 500 Internal Error)**:
```json
{
  "status": "error",
  "message": "Bucket não encontrado"
}
```

---

### 3. Fazer Upload de Imagem
Faz o upload de uma imagem do computador local para a pasta `originais/` no MinIO da VPS.
* **Método**: `POST`
* **Rota**: `/minio/upload`
* **Headers**: `Content-Type: multipart/form-data`
* **Corpo (Body)**:
  * Campo tipo arquivo (`File`) com a chave **`imagem`**.
* **Resposta de Sucesso (200 OK)**:
```json
{
  "status": "ok",
  "message": "Upload realizado com sucesso",
  "bucket": "gabaritos",
  "objectName": "originais/1727382828282-minha_imagem.jpg"
}
```

> [!TIP]
> Guarde o valor contido em `objectName` retornado nesta resposta. Ele será a chave primária para listar, visualizar e baixar esta imagem nas rotas seguintes.

---

### 4. Listar Arquivos
Retorna uma lista contendo todos os arquivos salvos no bucket configurado, juntamente com seus tamanhos em bytes e última modificação.
* **Método**: `GET`
* **Rota**: `/minio/list`
* **Resposta de Sucesso (200 OK)**:
```json
{
  "status": "ok",
  "bucket": "gabaritos",
  "objects": [
    {
      "name": "originais/1727382828282-minha_imagem.jpg",
      "size": 42023,
      "lastModified": "2026-06-02T18:30:15.000Z"
    }
  ]
}
```

---

### 5. Gerar URL Temporária (Link Assinado)
Obtém uma URL direta com token de segurança temporário de **15 minutos** para que o cliente acesse o arquivo diretamente do MinIO sem precisar de novas autenticações.
* **Método**: `GET`
* **Rota**: `/minio/url`
* **Parâmetros da Query**:
  * `objectName` (String): O identificador do objeto retornado pelo upload ou listagem (ex: `originais/1727382828282-minha_imagem.jpg`).
* **Resposta de Sucesso (200 OK)**:
```json
{
  "status": "ok",
  "objectName": "originais/1727382828282-minha_imagem.jpg",
  "url": "http://minio.vps7448.panel.icontainer.net:9000/gabaritos/originais/1727382828282-minha_imagem.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=..."
}
```

---

### 6. Streaming de Arquivo (Visualização/Download Inline)
Transmite os dados brutos da imagem em formato binário direto do MinIO para a resposta. Com a configuração do cabeçalho `inline`, a imagem renderiza diretamente no navegador ou no visualizador do cliente HTTP.
* **Método**: `GET`
* **Rota**: `/minio/download`
* **Parâmetros da Query**:
  * `objectName` (String): O caminho do objeto no bucket (ex: `originais/1727382828282-minha_imagem.jpg`).
* **Resposta**: Retorno binário da imagem (ex: `image/png`, `image/jpeg`).
* **Comportamento no Navegador**: Renderiza a imagem diretamente na aba aberta caso seja acessado via endereço URL.

---

## 🧪 6. Como Apresentar e Testar

### Configurando o Ambiente
1. Certifique-se de que o arquivo `.env` na raiz está preenchido com as chaves corretas do MinIO.
2. Certifique-se de que a API está rodando com o comando `npm run dev`.
3. Abra a ferramenta de sua escolha (**Insomnia** ou **Navegador**).

### Recomendações para a Apresentação Visual dos Testes
1. **Demonstre o Upload**: No Insomnia, mostre uma chamada para `/minio/upload` usando `multipart/form-data`. Mostre que o arquivo temporário aparece brevemente em `src/uploads/` e some logo em seguida, confirmando a higienização do disco local.
2. **Demonstre a Listagem**: Chame `/minio/list` para provar que a imagem realmente foi salva no MinIO hospedado na VPS.
3. **Demonstre o Download pelo Navegador**: Copie a URL `http://localhost:3000/minio/download?objectName=originais/NOME_SALVO.jpg` e cole na barra de endereços do Chrome/Firefox. A imagem será renderizada na tela em milissegundos devido ao pipeline de stream ativo no backend.
