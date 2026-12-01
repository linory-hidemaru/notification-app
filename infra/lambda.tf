locals {
  lambda_zip_path = "${path.module}/../backend/dist-lambda.zip"
  lambda_env = {
    EVENTS_TABLE    = aws_dynamodb_table.events.name
    CHANNELS_TABLE  = aws_dynamodb_table.channels.name
    SEND_LOGS_TABLE = aws_dynamodb_table.send_logs.name
    COUNTERS_TABLE  = aws_dynamodb_table.counters.name
  }
}

resource "aws_iam_role" "lambda_exec" {
  name = "${var.project_name}-lambda-exec"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "lambda_dynamodb" {
  name = "${var.project_name}-lambda-dynamodb"
  role = aws_iam_role.lambda_exec.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Query",
        "dynamodb:Scan",
      ]
      Resource = [
        aws_dynamodb_table.events.arn,
        aws_dynamodb_table.channels.arn,
        aws_dynamodb_table.send_logs.arn,
        "${aws_dynamodb_table.send_logs.arn}/index/*",
        aws_dynamodb_table.counters.arn,
      ]
    }]
  })
}

resource "aws_lambda_function" "api" {
  function_name    = "${var.project_name}-api"
  role             = aws_iam_role.lambda_exec.arn
  handler          = "dist/handlers/api.handler"
  runtime          = "nodejs24.x"
  filename         = local.lambda_zip_path
  source_code_hash = filebase64sha256(local.lambda_zip_path)
  timeout          = 15
  memory_size      = 256

  environment {
    variables = merge(
      local.lambda_env,
      var.require_origin_secret ? { ORIGIN_VERIFY_SECRET = random_password.origin_verify.result } : {}
    )
  }
}

# CloudFront経由のリクエストであることを確認するための秘密値。
# CloudFrontがAPIへのリクエストにヘッダーとして付与し、API Lambdaが照合する。
resource "random_password" "origin_verify" {
  length  = 48
  special = false
}

resource "aws_lambda_function" "daily_notifier" {
  function_name    = "${var.project_name}-daily-notifier"
  role             = aws_iam_role.lambda_exec.arn
  handler          = "dist/handlers/dailyNotifier.handler"
  runtime          = "nodejs24.x"
  filename         = local.lambda_zip_path
  source_code_hash = filebase64sha256(local.lambda_zip_path)
  timeout          = 60
  memory_size      = 256

  environment {
    variables = local.lambda_env
  }
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${aws_lambda_function.api.function_name}"
  retention_in_days = 30
}

resource "aws_cloudwatch_log_group" "daily_notifier" {
  name              = "/aws/lambda/${aws_lambda_function.daily_notifier.function_name}"
  retention_in_days = 30
}
