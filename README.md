# notification-app

支払日・入金日・誕生日・記念日などのイベントを登録しておき、該当日にSlackへ自動通知するアプリ。設計ドキュメントは[../docs/](../docs/)を参照。

## ローカル開発（Docker）

```bash
docker compose up --build
```

- Web UI: http://localhost:5173
- API: http://localhost:3000
- DynamoDB Admin (GUI): http://localhost:8001

初回起動時に`table-init`サービスがDynamoDB Localにテーブルを作成する。

日次バッチ（daily-notifier）をローカルで手動実行する場合:

```bash
docker compose run --rm backend npm run notify:local
```

テスト（DynamoDB Localが必要。専用のテーブルを作って、終了時に削除する）:

```bash
docker compose up -d dynamodb-local
cd backend
npm install
npm test
```

## 本番デプロイ（AWS / Terraform）

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars
# terraform.tfvars を編集してBasic認証のユーザー名・パスワードを設定

cd ../backend
npm install
npm run package   # dist-lambda.zip を生成

cd ../infra
terraform init
terraform apply
```

Terraform適用後、フロントエンドのビルド成果物をS3へ同期する:

```bash
cd ../frontend
npm install
npm run build   # 本番ビルドのAPI接続先は /api（VITE_API_BASE_URLは設定しない）
aws s3 sync dist/ "s3://$(terraform -chdir=../infra output -raw frontend_bucket_name)/" --delete
aws cloudfront create-invalidation \
  --distribution-id "$(terraform -chdir=../infra output -raw cloudfront_distribution_id)" \
  --paths "/*"
```

## 認証

Web UIとAPIは、どちらもCloudFrontのURLからアクセスし、同じBasic認証で保護する。

- APIは`https://<CloudFrontドメイン>/api/*`で公開する
- CloudFrontはAPIへの転送時に秘密ヘッダー`x-origin-verify`を付与し、API Lambdaが照合する。API GatewayのURLへの直接アクセスは403になる
- 秘密値はTerraformが生成する（stateに保存される）
- ローカル開発では`ORIGIN_VERIFY_SECRET`が未設定のため、照合は行わない

## ディレクトリ構成

- `backend/` — API（Express）+ 日次バッチ（daily-notifier）。Lambda / ローカルDocker両対応
- `frontend/` — Web UI（React + Vite）
- `infra/` — AWSインフラ（Terraform）
- `../docs/` — 要件定義書・基本設計書・詳細設計書（notification-project直下）
