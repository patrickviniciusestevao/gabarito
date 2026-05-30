# Teste MinIO Node.js API

Esta é uma API simples desenvolvida em **Node.js** com **Express** e **MinIO SDK** para testar a conexão e as operações de arquivos (upload, listagem, geração de links temporários e download) com um servidor **MinIO** hospedado em uma VPS.

---

## 🛠️ Tecnologias Utilizadas

- **Node.js** (ES Modules - `"type": "module"`)
- **Express** (Framework Web)
- **Multer** (Upload de arquivos multipart/form-data)
- **MinIO SDK** (Integração com MinIO)
- **Dotenv** (Gerenciamento de variáveis de ambiente)
- **CORS** (Compartilhamento de Recursos de Origem Cruzada)
- **Nodemon** (Ambiente de desenvolvimento)

---

## 🚀 Instalação e Configuração

### 1. Instalar as Dependências

No diretório do projeto, execute o seguinte comando para baixar todos os pacotes necessários:

```bash
npm install
```

### 2. Configurar as Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto contendo as suas credenciais reais de acesso ao MinIO da VPS. Você pode usar o `.env.example` como base:

```bash
cp .env.example .env
```

Abra o arquivo `.env` e edite os valores correspondentes:

```env
PORT=3333

MINIO_ENDPOINT=IP_DA_SUA_VPS
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=SUA_ACCESS_KEY
MINIO_SECRET_KEY=SUA_SECRET_KEY
MINIO_BUCKET=gabaritos
```

---

## 🏃 Como Rodar o Projeto

Para iniciar o servidor local no modo de desenvolvimento com hot-reload (Nodemon):

```bash
npm run dev
```

O terminal deverá exibir uma mensagem de sucesso indicando que o servidor está rodando na porta desejada (por padrão `3333`):

```text
=================================================
🚀 Servidor rodando em: http://localhost:3333
=================================================
```

---

## 📡 Como Testar os Endpoints

Você pode testar a API utilizando ferramentas como **Insomnia**, **Postman**, ou até mesmo via navegador e comandos curl.

### 1. Rota Principal (Health Check)
* **Método:** `GET`
* **URL:** `http://localhost:3333/`
* **Resposta esperada:**
  ```json
  {
    "status": "ok",
    "message": "API de teste MinIO em execução"
  }
  ```

---

### 2. Verificar Status do Bucket
* **Método:** `GET`
* **URL:** `http://localhost:3333/minio/status`
* **Descrição:** Verifica se o bucket configurado no `.env` (ex: `gabaritos`) existe no MinIO da VPS.
* **Resposta de sucesso (Bucket existe):**
  ```json
  {
    "status": "ok",
    "bucket": "gabaritos",
    "exists": true
  }
  ```
* **Resposta de erro (Bucket não existe):**
  ```json
  {
    "status": "error",
    "message": "Bucket não encontrado"
  }
  ```

---

### 3. Fazer Upload de Imagem
* **Método:** `POST`
* **URL:** `http://localhost:3333/minio/upload`
* **Corpo (Body):** `multipart/form-data`
  * **Campo (Key):** `imagem`
  * **Tipo (Type):** `File` (Selecione um arquivo de imagem da sua máquina)
* **Descrição:** O arquivo será salvo temporariamente na pasta local `src/uploads/`, enviado para o bucket na pasta `originais/` com um prefixo de timestamp (ex: `originais/1727382828282-nome.jpg`), e por fim, o arquivo local será excluído imediatamente.
* **Resposta de sucesso:**
  ```json
  {
    "status": "ok",
    "message": "Upload realizado com sucesso",
    "bucket": "gabaritos",
    "objectName": "originais/1727382828282-gabarito.jpg"
  }
  ```

---

### 4. Listar Arquivos no Bucket
* **Método:** `GET`
* **URL:** `http://localhost:3333/minio/list`
* **Descrição:** Retorna a listagem de todos os arquivos contidos no bucket.
* **Resposta esperada:**
  ```json
  {
    "status": "ok",
    "bucket": "gabaritos",
    "objects": [
      {
        "name": "originais/1727382828282-gabarito.jpg",
        "size": 123456,
        "lastModified": "2026-05-29T13:22:00.000Z"
      }
    ]
  }
  ```

---

### 5. Gerar URL Temporária (Link Assinado)
* **Método:** `GET`
* **URL:** `http://localhost:3333/minio/url?objectName=originais/NOME_DO_ARQUIVO.jpg`
* **Descrição:** Retorna um link público assinado com validade de **15 minutos** para acessar ou visualizar o arquivo.
* **Resposta esperada:**
  ```json
  {
    "status": "ok",
    "objectName": "originais/NOME_DO_ARQUIVO.jpg",
    "url": "http://IP_DA_VPS:9000/gabaritos/originais/NOME_DO_ARQUIVO.jpg?X-Amz-Algorithm=..."
  }
  ```

---

### 6. Download do Arquivo (Stream inline)
* **Método:** `GET`
* **URL:** `http://localhost:3333/minio/download?objectName=originais/NOME_DO_ARQUIVO.jpg`
* **Descrição:** Realiza a transferência do arquivo por meio de streaming direto do MinIO para a resposta da API HTTP. A visualização é aberta inline no navegador ou retornada diretamente no Postman/Insomnia.
