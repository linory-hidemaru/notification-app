resource "aws_dynamodb_table" "events" {
  name         = "${var.project_name}-Events"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "event_id"

  attribute {
    name = "event_id"
    type = "S"
  }
}

resource "aws_dynamodb_table" "channels" {
  name         = "${var.project_name}-Channels"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "channel_id"

  attribute {
    name = "channel_id"
    type = "S"
  }
}

resource "aws_dynamodb_table" "send_logs" {
  name         = "${var.project_name}-SendLogs"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "log_id"

  attribute {
    name = "log_id"
    type = "S"
  }
  attribute {
    name = "event_id"
    type = "S"
  }
  attribute {
    name = "sent_at"
    type = "S"
  }

  global_secondary_index {
    name            = "event_id-index"
    hash_key        = "event_id"
    range_key       = "sent_at"
    projection_type = "ALL"
  }
}

resource "aws_dynamodb_table" "counters" {
  name         = "${var.project_name}-Counters"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "counter_name"

  attribute {
    name = "counter_name"
    type = "S"
  }
}

# 採番カウンタの初期値をシードする。current_valueはLambdaがADD演算で更新するため、
# Terraform側では初期作成時のみ反映し、以降の値はTerraformの管理対象から外す。
resource "aws_dynamodb_table_item" "event_counter_seed" {
  table_name = aws_dynamodb_table.counters.name
  hash_key   = aws_dynamodb_table.counters.hash_key

  item = jsonencode({
    counter_name  = { S = "event" }
    current_value = { N = "0" }
  })

  lifecycle {
    ignore_changes = [item]
  }
}

resource "aws_dynamodb_table_item" "channel_counter_seed" {
  table_name = aws_dynamodb_table.counters.name
  hash_key   = aws_dynamodb_table.counters.hash_key

  item = jsonencode({
    counter_name  = { S = "channel" }
    current_value = { N = "0" }
  })

  lifecycle {
    ignore_changes = [item]
  }
}
